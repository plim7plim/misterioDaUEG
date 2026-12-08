-- Desafio 4 (O Ponto Cego): a prova é a palavra que aparece com o olho fechado (minúsculas, sem acento).
-- O desafio 4 exige o desafio 3; o banco guarda só o hash da resposta.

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

  if (new.solved & 8) = 8 and (previous_solved & 8) = 0 then
    if ((new.solved | previous_solved) & 4) = 0 then
      raise exception 'Conclua o desafio 3 antes do desafio 4.' using errcode = '23514';
    end if;
    if encode(sha256(convert_to('arquivo7:04:' || coalesce(headers ->> 'x-arquivo-answer-4', ''), 'UTF8')), 'hex')
         <> '1092d2efdb4bf83c6c2727e490e090079102a1a968f52a5ed2c32478286a147c' then
      raise exception 'Resposta do desafio 4 incorreta.' using errcode = '23514';
    end if;
  end if;

  -- Desafios 5 a 7 ainda não existem: ninguém pode marcá-los antes da hora.
  if (new.solved & 112) <> (previous_solved & 112) then
    raise exception 'Esses desafios ainda não estão disponíveis.' using errcode = '23514';
  end if;

  new.solved := new.solved | previous_solved;
  return new;
end;
$$;
