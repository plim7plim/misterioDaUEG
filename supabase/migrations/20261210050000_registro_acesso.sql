-- Desafio 6 (A Armadilha) personalizado: o Curador anota a hora em que cada jogador resolveu cada arquivo.
-- O jogador abre o "registro de acesso" (so o dele), le as linhas marcadas com ◈ (as que a conferente da copia
-- fiel confirmou; as outras o Curador adulterou) e usa os MINUTOS dessas linhas como codigo. A resposta de cada
-- jogador e diferente, entao nao ha o que vazar nem o que copiar de um colega.
-- A palavra do espectrograma continua valendo como segunda chave: o hash dela fica em seed-registro6.sql (fora do git).

create table if not exists arquivo_internal.resolvido_em (
  jogador uuid not null references public.arquivo_players(id) on delete cascade,
  desafio integer not null check (desafio between 1 and 7),
  em timestamptz not null default now(),
  primary key (jogador, desafio)
);
revoke all on arquivo_internal.resolvido_em from public, anon, authenticated;
alter table arquivo_internal.resolvido_em enable row level security;

create table if not exists arquivo_internal.palavra6 (
  hash text primary key
);
revoke all on arquivo_internal.palavra6 from public, anon, authenticated;
alter table arquivo_internal.palavra6 enable row level security;

-- Anota a hora em que cada bit de progresso foi ligado pela primeira vez.
create or replace function arquivo_internal.log_resolvido()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  d integer;
  v_antes integer := 0;
begin
  if tg_op = 'UPDATE' then
    v_antes := old.solved;
  end if;
  for d in 1..7 loop
    if (new.solved & (1 << (d - 1))) <> 0 and (v_antes & (1 << (d - 1))) = 0 then
      insert into arquivo_internal.resolvido_em (jogador, desafio) values (new.id, d)
      on conflict (jogador, desafio) do nothing;
    end if;
  end loop;
  return null;
end;
$$;
revoke all on function arquivo_internal.log_resolvido() from public, anon, authenticated;

drop trigger if exists arquivo_log_resolvido on public.arquivo_players;
create trigger arquivo_log_resolvido
after insert or update of solved on public.arquivo_players
for each row execute function arquivo_internal.log_resolvido();

-- Codigo do desafio 6 de um jogador: os minutos (2 digitos) das linhas conferidas, na ordem do registro:
-- desafio 1, 3 e 5, em horario de Brasilia. Null se faltar alguma hora.
create or replace function arquivo_internal.codigo_registro(p_jogador uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select case when count(*) = 3
    then string_agg(to_char(r.em at time zone 'America/Sao_Paulo', 'MI'), '' order by r.desafio)
  end
  from arquivo_internal.resolvido_em r
  where r.jogador = p_jogador and r.desafio in (1, 3, 5);
$$;
revoke all on function arquivo_internal.codigo_registro(uuid) from public, anon, authenticated;

-- Confere uma resposta. Os desafios 1 a 5 e 7 comparam com a tabela privada; o 6 compara com o registro do
-- proprio jogador (o do cabecalho x-arquivo-player) e com a palavra do espectrograma. Formato do 6: "codigo:palavra".
create or replace function arquivo_internal.resposta_certa(p_desafio integer, p_resposta text)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
  v_id uuid;
  v_esperado text;
  v_palavra text;
begin
  if p_desafio = 6 then
    select p.id into v_id
    from public.arquivo_players p
    where p.owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'));
    if v_id is null then
      return false;
    end if;
    v_esperado := arquivo_internal.codigo_registro(v_id);
    if v_esperado is null or split_part(coalesce(p_resposta, ''), ':', 1) <> v_esperado then
      return false;
    end if;
    v_palavra := split_part(p_resposta, ':', 2);
    return exists (
      select 1 from arquivo_internal.palavra6 w
      where w.hash = encode(sha256(convert_to('arquivo7:06w:' || v_palavra, 'UTF8')), 'hex')
    );
  end if;

  return exists (
    select 1 from arquivo_internal.respostas r
    where r.desafio = p_desafio
      and r.hash = encode(sha256(convert_to('arquivo7:0' || p_desafio || ':' || coalesce(p_resposta, ''), 'UTF8')), 'hex')
  );
end;
$$;
revoke all on function arquivo_internal.resposta_certa(integer, text) from public, anon, authenticated;

-- O registro de acesso do jogador, como o Curador o anotou. So quem concluiu o desafio 5.
-- Linhas dos desafios 1, 3 e 5: hora verdadeira, com segundos (a conferente guardou a hora exata). Linhas 2 e 4: o
-- Curador mexeu; ele nao tem a hora exata, entao a hora sai deslocada de 7 a 23 minutos e arredondada (:00).
create or replace function public.arquivo_registro()
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
  v_id uuid;
  v_nome text;
  v_solved integer;
  v_linhas json;
begin
  select p.id, p.nickname, p.solved into v_id, v_nome, v_solved
  from public.arquivo_players p
  where p.owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'));
  if v_id is null or (v_solved & 16) = 0 then
    return null;
  end if;

  select coalesce(json_agg(json_build_object(
      'desafio', r.desafio,
      'titulo', case r.desafio when 1 then 'A Fita' when 2 then 'A Última Gravação' when 3 then 'Os Apagados'
                               when 4 then 'O Ponto Cego' else 'O Informante' end,
      'quando', case when r.desafio in (1, 3, 5)
        then to_char(r.em at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI:')
             || lpad(greatest(1, floor(extract(second from (r.em at time zone 'America/Sao_Paulo')))::integer)::text, 2, '0')
        else to_char(
               (r.em + make_interval(mins =>
                  (7 + get_byte(sha256(convert_to(v_id::text || ':' || r.desafio, 'UTF8')), 0) % 17)
                  * (case when get_byte(sha256(convert_to(v_id::text || ':' || r.desafio, 'UTF8')), 1) % 2 = 0 then 1 else -1 end)))
               at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') || ':00'
      end
    ) order by r.desafio), '[]'::json)
  into v_linhas
  from arquivo_internal.resolvido_em r
  where r.jogador = v_id and r.desafio between 1 and 5;

  return json_build_object('jogador', v_nome, 'linhas', v_linhas);
end;
$$;
revoke all on function public.arquivo_registro() from public;
grant execute on function public.arquivo_registro() to anon;

-- Dicas novas do desafio 6.
delete from arquivo_internal.dicas where desafio = 6;
insert into arquivo_internal.dicas (desafio, nivel, erros_min, texto) values
  (6, 1, 20, 'Nem todas as linhas do registro são verdadeiras. Procure o que diferencia as que o Curador não mexeu.'),
  (6, 2, 40, 'O Curador não tem a hora exata: o que ele altera fica arredondado, sem segundos.'),
  (6, 3, 60, 'Das três linhas verdadeiras, use só os minutos (dois dígitos de cada), na ordem em que aparecem. Junte os três num código de seis dígitos.');
