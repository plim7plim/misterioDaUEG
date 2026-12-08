-- Desafio 3 (Os Apagados): a prova é a data original do registro 25-0211, só os dígitos.
-- O desafio 3 exige o desafio 2; o banco guarda só o hash da resposta.
alter table public.arquivo_players drop constraint arquivo_players_solved_check;
alter table public.arquivo_players
  add constraint arquivo_players_solved_check check (solved between 0 and 127);

create or replace function arquivo_internal.keep_solved()
returns trigger language plpgsql set search_path = ''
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
          is distinct from 'https://ueg07.vercel.app/fita/' then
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

  -- Desafios 4 a 7 ainda não existem: ninguém pode marcá-los antes da hora.
  if (new.solved & 120) <> (previous_solved & 120) then
    raise exception 'Esses desafios ainda não estão disponíveis.' using errcode = '23514';
  end if;

  new.solved := new.solved | previous_solved;
  return new;
end;
$$;
