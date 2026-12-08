
alter table public.arquivo_players drop constraint arquivo_players_solved_check;
alter table public.arquivo_players
  add constraint arquivo_players_solved_check check (solved between 0 and 3);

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

  new.solved := new.solved | previous_solved;
  return new;
end;
$$;
