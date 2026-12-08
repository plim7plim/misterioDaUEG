-- Vencedor: quem conclui os 7 desafios primeiro ganha uma coroa no placar e, na carta final, a instrução do prêmio.
-- O texto do prêmio (coluna premio) fica no seed secreto, fora do git.

alter table public.arquivo_players add column if not exists concluiu_em timestamptz;
grant select (concluiu_em) on public.arquivo_players to anon;
alter table arquivo_internal.carta_final add column if not exists premio text;

create or replace function public.arquivo_carta_final(p_codigo text)
returns text
language plpgsql stable security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
  esperado text;
  v_carta text;
  v_premio text;
  v_vencedor boolean;
begin
  if (select count(*) from arquivo_internal.cartas) <> 7 then
    return null;
  end if;
  select string_agg(codigo, '' order by numero) into esperado from arquivo_internal.cartas;
  if regexp_replace(coalesce(p_codigo, ''), '\D', '', 'g') is distinct from esperado then
    return null;
  end if;
  select texto, premio into v_carta, v_premio from arquivo_internal.carta_final where id = 1;
  select exists (
    select 1 from public.arquivo_players p
    where p.owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'))
      and p.concluiu_em is not null
      and p.concluiu_em = (select min(concluiu_em) from public.arquivo_players where solved = 127)
  ) into v_vencedor;
  if v_vencedor and v_premio is not null then
    return v_carta || chr(10) || chr(10) || v_premio;
  end if;
  return v_carta;
end;
$$;

-- Gatilho atualizado: marca a hora em que o jogador conclui os 7 desafios.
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
  if new.solved = 127 and previous_solved <> 127 then
    new.concluiu_em := now();
  end if;
  return new;
end;
$$;
