-- Espera de 10 minutos por resposta errada, guardada no banco (desafios 1, 2, 3, 4 e 6).
-- Limpar o navegador ou usar outra aba anônima não zera mais a espera. O erro é conferido no servidor,
-- então a resposta certa nunca gera espera.

create table if not exists arquivo_internal.espera (
  jogador uuid not null,
  desafio integer not null check (desafio in (1, 2, 3, 4, 6)),
  ate timestamptz not null,
  primary key (jogador, desafio)
);
revoke all on arquivo_internal.espera from public, anon, authenticated;
alter table arquivo_internal.espera enable row level security;

-- Segundos que faltam para o jogador (identificado pelo cabeçalho) poder tentar de novo.
create or replace function public.arquivo_espera(p_desafio integer)
returns integer
language sql stable security definer set search_path = ''
as $$
  select coalesce(max(ceil(extract(epoch from (e.ate - now())))), 0)::integer
  from arquivo_internal.espera e
  join public.arquivo_players p on p.id = e.jogador
  where e.desafio = p_desafio and e.ate > now()
    and p.owner_digest = sha256(convert_to(coalesce(current_setting('request.headers', true)::jsonb ->> 'x-arquivo-player', ''), 'UTF8'));
$$;

-- Registra um erro. Confere a resposta aqui: se estiver certa não pune. Só vale para quem já liberou o desafio.
create or replace function public.arquivo_errou(p_desafio integer, p_resposta text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
  v_id uuid;
  v_solved integer;
  v_hash text;
  v_certa boolean;
  v_resposta text := coalesce(p_resposta, '');
begin
  if p_desafio not in (1, 2, 3, 4, 6) then
    return 0;
  end if;
  select p.id, p.solved into v_id, v_solved
  from public.arquivo_players p
  where p.owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'));
  if v_id is null then
    return 0;
  end if;
  -- Já resolvido, ou ainda sem o desafio anterior: nada a punir.
  if (v_solved & (1 << (p_desafio - 1))) <> 0 then
    return 0;
  end if;
  if p_desafio > 1 and (v_solved & (1 << (p_desafio - 2))) = 0 then
    return 0;
  end if;
  if exists (select 1 from arquivo_internal.espera where jogador = v_id and desafio = p_desafio and ate > now()) then
    return public.arquivo_espera(p_desafio);
  end if;

  if p_desafio = 1 then
    v_certa := v_resposta = 'https://misteriodaueg.vercel.app/';
  else
    v_hash := case p_desafio
      when 2 then 'def96ec731af92ea416a15a63b2eb262bb0c5c14105d8c44207e76f3eda1a886'
      when 3 then '00c4633aa734dd01e0429e158249e17478137b8a53e55f2125cea5d5f0af4e26'
      when 4 then '1092d2efdb4bf83c6c2727e490e090079102a1a968f52a5ed2c32478286a147c'
      when 6 then 'c6b897172b29ea3e615a32c6c1af95e090508bf83e968d0584cebbdd85c45233'
    end;
    v_certa := encode(sha256(convert_to('arquivo7:0' || p_desafio || ':' || v_resposta, 'UTF8')), 'hex') = v_hash;
  end if;
  if v_certa then
    return 0;
  end if;

  insert into arquivo_internal.espera (jogador, desafio, ate)
  values (v_id, p_desafio, now() + interval '10 minutes')
  on conflict (jogador, desafio) do update set ate = excluded.ate;
  return 600;
end;
$$;

revoke all on function public.arquivo_espera(integer), public.arquivo_errou(integer, text) from public;
grant execute on function public.arquivo_espera(integer), public.arquivo_errou(integer, text) to anon;

-- Gatilho atualizado: bloqueia também durante a espera.
create or replace function arquivo_internal.keep_solved()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  previous_solved integer := 0;
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
begin
  if tg_op = 'UPDATE' then
    previous_solved := old.solved;
  end if;

  -- Espera de 10 minutos por resposta errada (desafios 1, 2, 3, 4 e 6): vale no banco, não só no navegador.
  if exists (
    select 1 from arquivo_internal.espera e
    where e.jogador = new.id and e.ate > now()
      and (new.solved & (1 << (e.desafio - 1))) <> 0
      and (previous_solved & (1 << (e.desafio - 1))) = 0
  ) then
    raise exception 'Desafio em espera por uma resposta errada.' using errcode = '23514';
  end if;

  if (new.solved & 1) = 1 and (previous_solved & 1) = 0
     and (headers ->> 'x-arquivo-answer')
          is distinct from 'https://misteriodaueg.vercel.app/' then
    raise exception 'Resposta do desafio 1 incorreta.' using errcode = '23514';
  end if;

  if (new.solved & 2) = 2 and (previous_solved & 2) = 0 then
    if ((new.solved | previous_solved) & 1) = 0 then
      raise exception 'Conclua o desafio 1 antes do desafio 2.' using errcode = '23514';
    end if;
    if encode(sha256(convert_to('arquivo7:02:' || coalesce(headers ->> 'x-arquivo-answer-2', ''), 'UTF8')), 'hex')
         <> 'def96ec731af92ea416a15a63b2eb262bb0c5c14105d8c44207e76f3eda1a886' then
      raise exception 'Resposta do desafio 2 incorreta.' using errcode = '23514';
    end if;
  end if;

  if (new.solved & 4) = 4 and (previous_solved & 4) = 0 then
    if ((new.solved | previous_solved) & 2) = 0 then
      raise exception 'Conclua o desafio 2 antes do desafio 3.' using errcode = '23514';
    end if;
    if encode(sha256(convert_to('arquivo7:03:' || coalesce(headers ->> 'x-arquivo-answer-3', ''), 'UTF8')), 'hex')
         <> '00c4633aa734dd01e0429e158249e17478137b8a53e55f2125cea5d5f0af4e26' then
      raise exception 'Resposta do desafio 3 incorreta.' using errcode = '23514';
    end if;
  end if;

  if (new.solved & 8) = 8 and (previous_solved & 8) = 0 then
    if ((new.solved | previous_solved) & 4) = 0 then
      raise exception 'Conclua o desafio 3 antes do desafio 4.' using errcode = '23514';
    end if;
    if encode(sha256(convert_to('arquivo7:04:' || coalesce(headers ->> 'x-arquivo-answer-4', ''), 'UTF8')), 'hex')
         <> '1092d2efdb4bf83c6c2727e490e090079102a1a968f52a5ed2c32478286a147c' then
      raise exception 'Resposta do desafio 4 incorreta.' using errcode = '23514';
    end if;
  end if;

  if (new.solved & 16) = 16 and (previous_solved & 16) = 0 then
    if exists (select 1 from arquivo_internal.penalidade_foto where id = 1 and ate > now()) then
      raise exception 'O enigma da foto está em espera por uma penalidade.' using errcode = '23514';
    end if;
    if ((new.solved | previous_solved) & 8) = 0 then
      raise exception 'Conclua o desafio 4 antes do desafio 5.' using errcode = '23514';
    end if;
    if encode(sha256(convert_to('arquivo7:05:' || coalesce(headers ->> 'x-arquivo-answer-5', ''), 'UTF8')), 'hex')
         <> '87ec77736f96e7c696d402721fc759b69e28050df35754739f2c5417c7db0ec0' then
      raise exception 'Resposta do desafio 5 incorreta.' using errcode = '23514';
    end if;
  end if;

  if (new.solved & 32) = 32 and (previous_solved & 32) = 0 then
    if ((new.solved | previous_solved) & 16) = 0 then
      raise exception 'Conclua o desafio 5 antes do desafio 6.' using errcode = '23514';
    end if;
    if encode(sha256(convert_to('arquivo7:06:' || coalesce(headers ->> 'x-arquivo-answer-6', ''), 'UTF8')), 'hex')
         <> 'c6b897172b29ea3e615a32c6c1af95e090508bf83e968d0584cebbdd85c45233' then
      raise exception 'Resposta do desafio 6 incorreta.' using errcode = '23514';
    end if;
  end if;

  if (new.solved & 64) = 64 and (previous_solved & 64) = 0 then
    if ((new.solved | previous_solved) & 32) = 0 then
      raise exception 'Conclua o desafio 6 antes do desafio 7.' using errcode = '23514';
    end if;
    if encode(sha256(convert_to('arquivo7:07:' || coalesce(headers ->> 'x-arquivo-answer-7', ''), 'UTF8')), 'hex')
         <> '4d125a78a60a559fe1d61011494504c08aa1f24ee2dc873b5cc95ecec1079bda' then
      raise exception 'Resposta do desafio 7 incorreta.' using errcode = '23514';
    end if;
  end if;

  new.solved := new.solved | previous_solved;
  if new.solved = 127 and previous_solved <> 127 then
    new.concluiu_em := now();
  end if;
  return new;
end;
$$;
