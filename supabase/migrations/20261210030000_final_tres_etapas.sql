-- Desafio 7 (A Verdade) em tres etapas, conferidas so no servidor:
--   1. separar as pecas autenticas do Livro de Revisões das forjadas;
--   2. nomear a chave de revisao que assinou as alteracoes e o seu dono;
--   3. escolher como divulgar (so "publicar o lacre" conclui, com as seis sequencias das cartas).
-- Ao concluir, a funcao devolve o codigo do desafio 7, que o cliente envia como prova (o gatilho keep_solved nao muda).
-- O conteudo (pecas, textos, hashes) NAO fica aqui: vai em supabase/seed-final.sql (arquivo local, fora do git).

create table if not exists arquivo_internal.final_pecas (
  id integer primary key,
  titulo text not null,
  texto text not null,
  verdadeira boolean not null
);

create table if not exists arquivo_internal.final_textos (
  chave text primary key,
  texto text not null
);

-- Hash da resposta da etapa 2: sha256('arquivo7:07:2:' || chave || ':' || dono), ja normalizados.
create table if not exists arquivo_internal.final_respostas (
  etapa integer primary key check (etapa = 2),
  hash text not null
);

create table if not exists arquivo_internal.final_progresso (
  jogador uuid primary key,
  etapa integer not null check (etapa between 1 and 3)
);

create table if not exists arquivo_internal.final_espera (
  jogador uuid primary key,
  ate timestamptz not null
);

revoke all on arquivo_internal.final_pecas, arquivo_internal.final_textos, arquivo_internal.final_respostas,
  arquivo_internal.final_progresso, arquivo_internal.final_espera from public, anon, authenticated;
alter table arquivo_internal.final_pecas enable row level security;
alter table arquivo_internal.final_textos enable row level security;
alter table arquivo_internal.final_respostas enable row level security;
alter table arquivo_internal.final_progresso enable row level security;
alter table arquivo_internal.final_espera enable row level security;

-- Tira acento e deixa so letras e numeros em minusculas.
create or replace function arquivo_internal.final_normalizar(p_texto text)
returns text
language sql immutable set search_path = ''
as $$
  select regexp_replace(
    translate(lower(coalesce(p_texto, '')),
      'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'),
    '[^a-z0-9]', '', 'g');
$$;
revoke all on function arquivo_internal.final_normalizar(text) from public, anon, authenticated;

-- Situacao do jogador no desafio 7. Devolve null para quem ainda nao concluiu os seis primeiros.
create or replace function public.arquivo_final_estado()
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
  v_id uuid;
  v_solved integer;
  v_etapa integer;
  v_espera integer := 0;
  v_ate timestamptz;
begin
  select p.id, p.solved into v_id, v_solved
  from public.arquivo_players p
  where p.owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'));
  if v_id is null or (v_solved & 63) <> 63 then
    return null;
  end if;

  if (v_solved & 64) <> 0 then
    return json_build_object(
      'etapa', 4,
      'revelacao', (select t.texto from arquivo_internal.final_textos t where t.chave = 'revelacao'));
  end if;

  select coalesce((select f.etapa from arquivo_internal.final_progresso f where f.jogador = v_id), 1) into v_etapa;

  if not arquivo_internal.sem_espera() then
    select e.ate into v_ate from arquivo_internal.final_espera e where e.jogador = v_id;
    if v_ate is not null and v_ate > now() then
      v_espera := ceil(extract(epoch from (v_ate - now())))::integer;
    end if;
  end if;

  return json_build_object(
    'etapa', v_etapa,
    'espera', v_espera,
    'intro', (select t.texto from arquivo_internal.final_textos t where t.chave = 'intro'),
    'enunciado', (select t.texto from arquivo_internal.final_textos t where t.chave = 'etapa' || v_etapa),
    'pecas', (select coalesce(json_agg(json_build_object('id', x.id, 'titulo', x.titulo, 'texto', x.texto) order by x.id), '[]'::json)
              from arquivo_internal.final_pecas x),
    'quadro', case when v_etapa >= 2 then (select t.texto from arquivo_internal.final_textos t where t.chave = 'quadro') end,
    'opcoes', case when v_etapa = 3 then
        (select coalesce(json_agg(json_build_object('id', substr(t.chave, 7)::integer, 'texto', t.texto) order by t.chave), '[]'::json)
         from arquivo_internal.final_textos t where t.chave ~ '^opcao_[0-9]+$')
      end);
end;
$$;

revoke all on function public.arquivo_final_estado() from public;
grant execute on function public.arquivo_final_estado() to anon;

-- Tenta uma etapa. p_resposta/p_extra dependem da etapa:
--   1: p_resposta = ids das pecas autenticas, separados por virgula;
--   2: p_resposta = chave de revisao, p_extra = dono da chave;
--   3: p_resposta = numero da opcao, p_extra = as seis sequencias (so na opcao do lacre).
-- Errar a etapa 1 ou 2 custa 10 minutos de espera por jogador (a menos que o modo de teste esteja ligado).
create or replace function public.arquivo_final_tentar(p_etapa integer, p_resposta text, p_extra text default null)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
  v_id uuid;
  v_solved integer;
  v_etapa integer;
  v_livre boolean := arquivo_internal.sem_espera();
  v_ate timestamptz;
  v_ids text;
  v_certos text;
  v_chave text;
  v_dono text;
  v_opcao integer;
  v_lacre text;
  v_esperado text;
begin
  select p.id, p.solved into v_id, v_solved
  from public.arquivo_players p
  where p.owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'));
  if v_id is null or (v_solved & 63) <> 63 or (v_solved & 64) <> 0 then
    return json_build_object('ok', false, 'espera', 0);
  end if;

  select coalesce((select f.etapa from arquivo_internal.final_progresso f where f.jogador = v_id), 1) into v_etapa;
  if p_etapa is distinct from v_etapa then
    return json_build_object('ok', false, 'espera', 0, 'etapa', v_etapa);
  end if;

  if v_etapa in (1, 2) and not v_livre then
    select e.ate into v_ate from arquivo_internal.final_espera e where e.jogador = v_id;
    if v_ate is not null and v_ate > now() then
      return json_build_object('ok', false, 'etapa', v_etapa,
        'espera', ceil(extract(epoch from (v_ate - now())))::integer);
    end if;
  end if;

  if v_etapa = 1 then
    select coalesce(string_agg(x::text, ',' order by x), '') into v_ids
    from (select distinct nullif(s, '')::integer as x
          from regexp_split_to_table(regexp_replace(coalesce(p_resposta, ''), '[^0-9,]', '', 'g'), ',') as s
          where s <> '' and length(s) <= 3) q;
    select coalesce(string_agg(id::text, ',' order by id), '') into v_certos
    from arquivo_internal.final_pecas where verdadeira;
    if v_ids = v_certos and v_certos <> '' then
      insert into arquivo_internal.final_progresso (jogador, etapa) values (v_id, 2)
      on conflict (jogador) do update set etapa = 2;
      return json_build_object('ok', true, 'etapa', 2, 'espera', 0,
        'mensagem', (select t.texto from arquivo_internal.final_textos t where t.chave = 'ok1'));
    end if;
  elsif v_etapa = 2 then
    v_chave := arquivo_internal.final_normalizar(p_resposta);
    v_dono := regexp_replace(arquivo_internal.final_normalizar(p_extra), '^o(?=curador)', '');
    if exists (
      select 1 from arquivo_internal.final_respostas r
      where r.etapa = 2
        and r.hash = encode(sha256(convert_to('arquivo7:07:2:' || v_chave || ':' || v_dono, 'UTF8')), 'hex')
    ) then
      insert into arquivo_internal.final_progresso (jogador, etapa) values (v_id, 3)
      on conflict (jogador) do update set etapa = 3;
      return json_build_object('ok', true, 'etapa', 3, 'espera', 0,
        'mensagem', (select t.texto from arquivo_internal.final_textos t where t.chave = 'ok2'));
    end if;
  else
    v_opcao := nullif(regexp_replace(coalesce(p_resposta, ''), '\D', '', 'g'), '')::integer;
    if v_opcao is null or not exists (select 1 from arquivo_internal.final_textos t where t.chave = 'opcao_' || v_opcao) then
      return json_build_object('ok', false, 'etapa', 3, 'espera', 0);
    end if;
    if v_opcao <> (select t.texto::integer from arquivo_internal.final_textos t where t.chave = 'opcao_certa') then
      return json_build_object('ok', false, 'etapa', 3, 'espera', 0,
        'fim_ruim', true,
        'mensagem', (select t.texto from arquivo_internal.final_textos t where t.chave = 'fim_ruim_' || v_opcao));
    end if;
    v_lacre := regexp_replace(coalesce(p_extra, ''), '\D', '', 'g');
    select string_agg(c.codigo, '' order by c.numero) into v_esperado
    from arquivo_internal.cartas c where c.numero between 1 and 6;
    if v_esperado is null or v_lacre <> v_esperado then
      return json_build_object('ok', false, 'etapa', 3, 'espera', 0,
        'mensagem', (select t.texto from arquivo_internal.final_textos t where t.chave = 'lacre_errado'));
    end if;
    return json_build_object('ok', true, 'etapa', 4, 'espera', 0,
      'codigo', (select t.texto from arquivo_internal.final_textos t where t.chave = 'codigo'),
      'revelacao', (select t.texto from arquivo_internal.final_textos t where t.chave = 'revelacao'));
  end if;

  -- Errou a etapa 1 ou 2.
  if not v_livre then
    insert into arquivo_internal.final_espera (jogador, ate) values (v_id, now() + interval '10 minutes')
    on conflict (jogador) do update set ate = excluded.ate;
    return json_build_object('ok', false, 'etapa', v_etapa, 'espera', 600);
  end if;
  return json_build_object('ok', false, 'etapa', v_etapa, 'espera', 0, 'livre', true);
end;
$$;

revoke all on function public.arquivo_final_tentar(integer, text, text) from public;
grant execute on function public.arquivo_final_tentar(integer, text, text) to anon;
