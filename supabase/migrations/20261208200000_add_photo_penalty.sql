-- Penalidade compartilhada do desafio 5 (enigma da foto): se alguém erra o código, TODOS os jogadores esperam 24 horas.
-- A tabela guarda quem errou, o que digitou e até quando vale a espera. O gatilho também bloqueia a resposta certa durante a espera.

create table if not exists arquivo_internal.penalidade_foto (
  id integer primary key default 1 check (id = 1),
  jogador text,
  tentativa text,
  ate timestamptz not null default now()
);
insert into arquivo_internal.penalidade_foto (id) values (1) on conflict do nothing;
revoke all on arquivo_internal.penalidade_foto from public, anon, authenticated;
alter table arquivo_internal.penalidade_foto enable row level security;

-- Histórico público de todas as tentativas erradas no enigma da foto.
create table if not exists arquivo_internal.tentativas_foto (
  id bigserial primary key,
  jogador text not null,
  tentativa text not null,
  feito_em timestamptz not null default now()
);
revoke all on arquivo_internal.tentativas_foto from public, anon, authenticated;
alter table arquivo_internal.tentativas_foto enable row level security;

create or replace function public.arquivo_tentativas_foto()
returns json
language sql stable security definer set search_path = ''
as $$
  select coalesce(json_agg(t), '[]'::json)
  from (select jogador, tentativa, feito_em from arquivo_internal.tentativas_foto order by id desc limit 100) t;
$$;
revoke all on function public.arquivo_tentativas_foto() from public;
grant execute on function public.arquivo_tentativas_foto() to anon;

-- Penalidade em vigor (ou null).
create or replace function public.arquivo_penalidade_foto()
returns json
language sql stable security definer set search_path = ''
as $$
  select case when ate > now()
    then json_build_object('jogador', jogador, 'tentativa', tentativa, 'restante', ceil(extract(epoch from (ate - now()))))
  end
  from arquivo_internal.penalidade_foto where id = 1;
$$;

-- Registra um erro no desafio 5. Só vale para quem já concluiu o 4 e ainda não o 5, e nunca pune a resposta certa.
create or replace function public.arquivo_errou_foto(p_tentativa text)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
  v_nome text;
  digitos text := regexp_replace(coalesce(p_tentativa, ''), '\D', '', 'g');
begin
  select p.nickname into v_nome
  from public.arquivo_players p
  where p.owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'))
    and (p.solved & 8) <> 0 and (p.solved & 16) = 0;
  if v_nome is null then
    return null;
  end if;
  if exists (select 1 from arquivo_internal.penalidade_foto where id = 1 and ate > now()) then
    return public.arquivo_penalidade_foto();
  end if;
  if encode(sha256(convert_to('arquivo7:05:' || digitos, 'UTF8')), 'hex') = '87ec77736f96e7c696d402721fc759b69e28050df35754739f2c5417c7db0ec0' then
    return null;
  end if;
  insert into arquivo_internal.tentativas_foto (jogador, tentativa) values (v_nome, left(coalesce(p_tentativa, ''), 40));
  update arquivo_internal.penalidade_foto
     set jogador = v_nome, tentativa = left(coalesce(p_tentativa, ''), 40), ate = now() + interval '24 hours'
   where id = 1;
  return public.arquivo_penalidade_foto();
end;
$$;

revoke all on function public.arquivo_penalidade_foto(), public.arquivo_errou_foto(text) from public;
grant execute on function public.arquivo_penalidade_foto(), public.arquivo_errou_foto(text) to anon;

-- Gatilho atualizado (agora security definer para enxergar a tabela da penalidade).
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
  return new;
end;
$$;
