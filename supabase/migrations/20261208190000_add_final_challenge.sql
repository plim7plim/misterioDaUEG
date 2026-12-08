-- Desafio 7 (O Olho): 7 cliques no jogador-isca do placar, depois de concluir os seis anteriores, revelam o código.
-- O código vem da função public.arquivo_revelar(), criada à parte em supabase/seed-revelacao.sql (arquivo local, fora do git).
-- Aqui só ficam o hash da resposta e o jogador-isca.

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

  if (new.solved & 16) = 16 and (previous_solved & 16) = 0 then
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

-- Jogador-isca do desafio 7: o nome é um anagrama de PLINIO. Ninguém consegue entrar com ele (digest aleatório).
insert into public.arquivo_players (id, nickname, solved, owner_digest)
select gen_random_uuid(), 'Nipoli', 0, sha256(convert_to(gen_random_uuid()::text, 'UTF8'))
where not exists (select 1 from public.arquivo_players where nickname_key = 'nipoli');
