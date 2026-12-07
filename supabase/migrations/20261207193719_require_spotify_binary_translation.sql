
drop trigger preserve_solved on public.arquivo_players;

update public.arquivo_players set solved = solved & ~1 where solved & 1 = 1;

create or replace function arquivo_internal.keep_solved()
returns trigger language plpgsql set search_path = ''
as $$
declare
  previous_solved integer := 0;
begin
  if tg_op = 'UPDATE' then
    previous_solved := old.solved;
  end if;
  if (new.solved & 1) = 1 and (previous_solved & 1) = 0
     and (current_setting('request.headers', true)::jsonb ->> 'x-arquivo-answer')
          is distinct from 'https://ueg07.vercel.app/fita/' then
    raise exception 'Resposta do desafio 1 incorreta.' using errcode = '23514';
  end if;
  new.solved := new.solved | previous_solved;
  return new;
end;
$$;

create trigger preserve_solved before insert or update on public.arquivo_players
for each row execute function arquivo_internal.keep_solved();
