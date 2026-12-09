-- As respostas deixam o navegador: o servidor confere cada tentativa e o JavaScript nao guarda mais hash nenhum.
-- As impressoes digitais ficam na tabela privada arquivo_internal.respostas, preenchida por supabase/seed-respostas.sql
-- (arquivo local, fora do git). Rode a migracao e depois o seed; antes do seed toda resposta e recusada.

create schema if not exists arquivo_internal;

create table if not exists arquivo_internal.respostas (
  desafio integer primary key check (desafio between 1 and 7),
  hash text not null
);
revoke all on arquivo_internal.respostas from public, anon, authenticated;
alter table arquivo_internal.respostas enable row level security;

-- Confere uma resposta (ja normalizada) contra a tabela privada. So o banco chama; o navegador nao tem acesso.
create or replace function arquivo_internal.resposta_certa(p_desafio integer, p_resposta text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from arquivo_internal.respostas r
    where r.desafio = p_desafio
      and r.hash = encode(sha256(convert_to('arquivo7:0' || p_desafio || ':' || coalesce(p_resposta, ''), 'UTF8')), 'hex')
  );
$$;
revoke all on function arquivo_internal.resposta_certa(integer, text) from public, anon, authenticated;

-- Unica porta para tentar um desafio (1 a 6). Devolve {certa, espera, penalidade}.
-- Errar custa 10 minutos de espera por jogador (desafios 1, 2, 3, 4 e 6) ou a penalidade compartilhada de 24 h (desafio 5).
-- Durante a espera a tentativa nem e conferida, entao nao da para adivinhar online. A resposta certa nunca gera espera.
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

  -- Sem o desafio anterior, nao tem como tentar este.
  if p_desafio > 1 and (v_solved & (1 << (p_desafio - 2))) = 0 then
    return json_build_object('certa', false, 'espera', 0);
  end if;

  -- Ja resolvido: so confere (recupera o progresso), sem punir.
  if (v_solved & (1 << (p_desafio - 1))) <> 0 then
    return json_build_object('certa', arquivo_internal.resposta_certa(p_desafio, v_resposta), 'espera', 0);
  end if;

  if p_desafio = 5 then
    if exists (select 1 from arquivo_internal.penalidade_foto where id = 1 and ate > now()) then
      return json_build_object('certa', false, 'espera', 0, 'penalidade', public.arquivo_penalidade_foto());
    end if;
    v_digitos := regexp_replace(v_resposta, '\D', '', 'g');
    if arquivo_internal.resposta_certa(5, v_digitos) then
      return json_build_object('certa', true, 'espera', 0);
    end if;
    insert into arquivo_internal.tentativas_foto (jogador, tentativa) values (v_nome, left(v_resposta, 40));
    update arquivo_internal.penalidade_foto
       set jogador = v_nome, tentativa = left(v_resposta, 40), ate = now() + interval '24 hours'
     where id = 1;
    return json_build_object('certa', false, 'espera', 0, 'penalidade', public.arquivo_penalidade_foto());
  end if;

  v_espera := public.arquivo_espera(p_desafio);
  if v_espera > 0 then
    return json_build_object('certa', false, 'espera', v_espera);
  end if;

  if arquivo_internal.resposta_certa(p_desafio, v_resposta) then
    return json_build_object('certa', true, 'espera', 0);
  end if;

  insert into arquivo_internal.espera (jogador, desafio, ate)
  values (v_id, p_desafio, now() + interval '10 minutes')
  on conflict (jogador, desafio) do update set ate = excluded.ate;
  return json_build_object('certa', false, 'espera', 600);
end;
$$;

revoke all on function public.arquivo_tentar(integer, text) from public;
grant execute on function public.arquivo_tentar(integer, text) to anon;

-- Os dois registros de erro antigos tinham as respostas escritas dentro. Saem de cena.
drop function if exists public.arquivo_errou(integer, text);
drop function if exists public.arquivo_errou_foto(text);

-- Gatilho: marca um desafio como concluido so com a prova certa, na ordem. Agora le a tabela privada, sem hash no codigo.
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

  -- Espera de 10 minutos por resposta errada (desafios 1, 2, 3, 4 e 6).
  if exists (
    select 1 from arquivo_internal.espera e
    where e.jogador = new.id and e.ate > now()
      and (new.solved & (1 << (e.desafio - 1))) <> 0
      and (previous_solved & (1 << (e.desafio - 1))) = 0
  ) then
    raise exception 'Desafio em espera por uma resposta errada.' using errcode = '23514';
  end if;

  if (new.solved & 1) = 1 and (previous_solved & 1) = 0
     and not arquivo_internal.resposta_certa(1, headers ->> 'x-arquivo-answer') then
    raise exception 'Resposta do desafio 1 incorreta.' using errcode = '23514';
  end if;

  if (new.solved & 2) = 2 and (previous_solved & 2) = 0 then
    if ((new.solved | previous_solved) & 1) = 0 then
      raise exception 'Conclua o desafio 1 antes do desafio 2.' using errcode = '23514';
    end if;
    if not arquivo_internal.resposta_certa(2, headers ->> 'x-arquivo-answer-2') then
      raise exception 'Resposta do desafio 2 incorreta.' using errcode = '23514';
    end if;
  end if;

  if (new.solved & 4) = 4 and (previous_solved & 4) = 0 then
    if ((new.solved | previous_solved) & 2) = 0 then
      raise exception 'Conclua o desafio 2 antes do desafio 3.' using errcode = '23514';
    end if;
    if not arquivo_internal.resposta_certa(3, headers ->> 'x-arquivo-answer-3') then
      raise exception 'Resposta do desafio 3 incorreta.' using errcode = '23514';
    end if;
  end if;

  if (new.solved & 8) = 8 and (previous_solved & 8) = 0 then
    if ((new.solved | previous_solved) & 4) = 0 then
      raise exception 'Conclua o desafio 3 antes do desafio 4.' using errcode = '23514';
    end if;
    if not arquivo_internal.resposta_certa(4, headers ->> 'x-arquivo-answer-4') then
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
    if not arquivo_internal.resposta_certa(5, headers ->> 'x-arquivo-answer-5') then
      raise exception 'Resposta do desafio 5 incorreta.' using errcode = '23514';
    end if;
  end if;

  if (new.solved & 32) = 32 and (previous_solved & 32) = 0 then
    if ((new.solved | previous_solved) & 16) = 0 then
      raise exception 'Conclua o desafio 5 antes do desafio 6.' using errcode = '23514';
    end if;
    if not arquivo_internal.resposta_certa(6, headers ->> 'x-arquivo-answer-6') then
      raise exception 'Resposta do desafio 6 incorreta.' using errcode = '23514';
    end if;
  end if;

  if (new.solved & 64) = 64 and (previous_solved & 64) = 0 then
    if ((new.solved | previous_solved) & 32) = 0 then
      raise exception 'Conclua o desafio 6 antes do desafio 7.' using errcode = '23514';
    end if;
    if not arquivo_internal.resposta_certa(7, headers ->> 'x-arquivo-answer-7') then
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
