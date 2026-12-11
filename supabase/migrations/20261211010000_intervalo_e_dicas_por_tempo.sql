-- Ritmo do jogo.
-- 1) Intervalo entre enigmas: o proximo enigma aparece na hora, mas so aceita resposta 15 minutos depois de o
--    anterior ser resolvido (o site mostra um cronometro). Vale no banco: arquivo_tentar, o desafio 7 e um gatilho
--    em arquivo_players recusam o progresso antes da hora. Contas antigas, sem hora registrada, nao esperam.
-- 2) Dicas por tempo (por jogador, contadas a partir da abertura do enigma): 1 h, 2 h 30 e 4 h.
--    Substituem as dicas por erros. No modo de teste (sem_espera_ate) nao ha intervalo e as dicas saem a cada 30 s.
-- Mudar o intervalo: editar arquivo_internal.intervalo_abertura(). Mudar uma dica:
--   update arquivo_internal.dicas set minutos = 90 where desafio = 3 and nivel = 2;

create or replace function arquivo_internal.intervalo_abertura()
returns interval
language sql immutable
as $$ select interval '15 minutes' $$;

-- Hora em que o enigma p_desafio abriu para o jogador: a resolucao do anterior. Null para o primeiro e para contas sem registro.
create or replace function arquivo_internal.abertura_em(p_jogador uuid, p_desafio integer)
returns timestamptz
language sql stable security definer set search_path = ''
as $$
  select r.em from arquivo_internal.resolvido_em r where r.jogador = p_jogador and r.desafio = p_desafio - 1;
$$;

-- Segundos que faltam para o enigma aceitar respostas (0 = ja aceita; sempre 0 no modo de teste).
create or replace function arquivo_internal.aguarde(p_jogador uuid, p_desafio integer)
returns integer
language sql stable security definer set search_path = ''
as $$
  select case
    when p_desafio < 2 or arquivo_internal.sem_espera() then 0
    else coalesce(greatest(0, ceil(extract(epoch from (
      arquivo_internal.abertura_em(p_jogador, p_desafio) + arquivo_internal.intervalo_abertura() - now()
    ))))::integer, 0)
  end;
$$;
revoke all on function arquivo_internal.intervalo_abertura(), arquivo_internal.abertura_em(uuid, integer), arquivo_internal.aguarde(uuid, integer) from public, anon, authenticated;

-- Segundos que faltam para o enigma aceitar respostas, para o jogador do cabecalho.
create or replace function public.arquivo_abertura(p_desafio integer)
returns integer
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select arquivo_internal.aguarde(p.id, p_desafio)
    from public.arquivo_players p
    where p.owner_digest = sha256(convert_to(coalesce(current_setting('request.headers', true)::jsonb ->> 'x-arquivo-player', ''), 'UTF8'))
  ), 0);
$$;
revoke all on function public.arquivo_abertura(integer) from public;
grant execute on function public.arquivo_abertura(integer) to anon;

-- Gatilho: ninguem avanca antes da hora, nem por chamada direta. Um enigma por vez.
create or replace function arquivo_internal.guarda_intervalo()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  d integer;
  v_antes integer := 0;
  v_novos integer := 0;
begin
  if arquivo_internal.sem_espera() then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    v_antes := old.solved;
  end if;
  for d in 1..7 loop
    if (new.solved & (1 << (d - 1))) <> 0 and (v_antes & (1 << (d - 1))) = 0 then
      v_novos := v_novos + 1;
      if arquivo_internal.aguarde(new.id, d) > 0 then
        raise exception 'Este arquivo ainda não abre para respostas.' using errcode = '23514';
      end if;
    end if;
  end loop;
  if v_novos > 1 then
    raise exception 'Um arquivo por vez.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function arquivo_internal.guarda_intervalo() from public, anon, authenticated;

drop trigger if exists arquivo_guarda_intervalo on public.arquivo_players;
create trigger arquivo_guarda_intervalo
before insert or update of solved on public.arquivo_players
for each row execute function arquivo_internal.guarda_intervalo();

-- Dicas por tempo.
alter table arquivo_internal.dicas add column if not exists minutos integer;
update arquivo_internal.dicas set minutos = case nivel when 1 then 60 when 2 then 150 else 240 end;

create or replace function public.arquivo_dicas()
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
  v_id uuid;
  v_solved integer;
  v_entrou timestamptz;
  v_teste boolean := arquivo_internal.sem_espera();
  v_resultado json;
begin
  select p.id, p.solved, p.joined_at into v_id, v_solved, v_entrou
  from public.arquivo_players p
  where p.owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'));
  if v_id is null then
    return '[]'::json;
  end if;

  select coalesce(json_agg(r order by r.desafio), '[]'::json) into v_resultado
  from (
    select
      d.desafio,
      (
        select json_agg(json_build_object(
          'nivel', x.nivel,
          'liberada', x.falta <= 0,
          'restante', greatest(0, x.falta),
          'texto', case when x.falta <= 0 then x.texto end
        ) order by x.nivel)
        from (
          select di.nivel, di.texto,
                 ceil(extract(epoch from (
                   b.base + (case when v_teste then di.nivel * 30 else di.minutos * 60 end) * interval '1 second' - now()
                 )))::integer as falta
          from arquivo_internal.dicas di
          cross join lateral (select coalesce(arquivo_internal.abertura_em(v_id, d.desafio), v_entrou) as base) b
          where di.desafio = d.desafio
        ) x
      ) as niveis
    from generate_series(1, 6) as d(desafio)
    where (d.desafio = 1 or (v_solved & (1 << (d.desafio - 2))) <> 0)
      and (v_solved & (1 << (d.desafio - 1))) = 0
  ) r;
  return v_resultado;
end;
$$;
revoke all on function public.arquivo_dicas() from public;
grant execute on function public.arquivo_dicas() to anon;

-- arquivo_tentar com o intervalo de abertura.
create or replace function public.arquivo_tentar(p_desafio integer, p_resposta text)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
  v_id uuid;
  v_nome text;
  v_solved integer;
  v_resposta text := coalesce(p_resposta, '');
  v_digitos text;
  v_espera integer;
  v_aguarde integer;
  v_livre boolean := arquivo_internal.sem_espera();
begin
  if p_desafio is null or p_desafio not between 1 and 6 then
    return json_build_object('certa', false, 'espera', 0);
  end if;

  select p.id, p.nickname, p.solved into v_id, v_nome, v_solved
  from public.arquivo_players p
  where p.owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'));
  if v_id is null then
    return json_build_object('certa', false, 'espera', 0);
  end if;

  if p_desafio > 1 and (v_solved & (1 << (p_desafio - 2))) = 0 then
    return json_build_object('certa', false, 'espera', 0);
  end if;

  if (v_solved & (1 << (p_desafio - 1))) <> 0 then
    return json_build_object('certa', arquivo_internal.resposta_certa(p_desafio, v_resposta), 'espera', 0);
  end if;

  -- O enigma ja pode ser visto, mas so abre para respostas 15 minutos depois do anterior (fora do modo de teste).
  if not v_livre then
    v_aguarde := arquivo_internal.aguarde(v_id, p_desafio);
    if v_aguarde > 0 then
      return json_build_object('certa', false, 'espera', 0, 'aguarde', v_aguarde);
    end if;
  end if;

  if p_desafio = 5 then
    if not v_livre and exists (select 1 from arquivo_internal.penalidade_foto where id = 1 and ate > now()) then
      return json_build_object('certa', false, 'espera', 0, 'penalidade', public.arquivo_penalidade_foto());
    end if;
    v_digitos := regexp_replace(v_resposta, '\D', '', 'g');
    if arquivo_internal.resposta_certa(5, v_digitos) then
      return json_build_object('certa', true, 'espera', 0);
    end if;
    perform arquivo_internal.registrar_erro(v_id, 5);
    if v_livre then
      return json_build_object('certa', false, 'espera', 0, 'livre', true);
    end if;
    insert into arquivo_internal.tentativas_foto (jogador, tentativa) values (v_nome, left(v_resposta, 40));
    update arquivo_internal.penalidade_foto
       set jogador = v_nome, tentativa = left(v_resposta, 40), ate = now() + interval '24 hours'
     where id = 1;
    return json_build_object('certa', false, 'espera', 0, 'penalidade', public.arquivo_penalidade_foto());
  end if;

  if not v_livre then
    v_espera := public.arquivo_espera(p_desafio);
    if v_espera > 0 then
      return json_build_object('certa', false, 'espera', v_espera);
    end if;
  end if;

  if arquivo_internal.resposta_certa(p_desafio, v_resposta) then
    return json_build_object('certa', true, 'espera', 0);
  end if;

  perform arquivo_internal.registrar_erro(v_id, p_desafio);

  if v_livre then
    return json_build_object('certa', false, 'espera', 0, 'livre', true);
  end if;

  insert into arquivo_internal.espera (jogador, desafio, ate)
  values (v_id, p_desafio, now() + interval '10 minutes')
  on conflict (jogador, desafio) do update set ate = excluded.ate;
  return json_build_object('certa', false, 'espera', 600);
end;
$$;

revoke all on function public.arquivo_tentar(integer, text) from public;
grant execute on function public.arquivo_tentar(integer, text) to anon;

-- Desafio 7 com o intervalo de abertura.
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

  v_espera := greatest(v_espera, arquivo_internal.aguarde(v_id, 7));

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
  v_aguarde integer;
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

  if not v_livre then
    v_aguarde := arquivo_internal.aguarde(v_id, 7);
    if v_aguarde > 0 then
      return json_build_object('ok', false, 'etapa', v_etapa, 'espera', v_aguarde);
    end if;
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
