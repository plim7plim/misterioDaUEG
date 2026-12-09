-- Modo de teste: enquanto "sem_espera_ate" estiver no futuro, resposta errada não gera espera (10 min)
-- nem a punição de 24h do enigma 5. Desliga sozinho quando a data passa.
-- Ligar:     update arquivo_internal.config set valor = '2026-12-11 03:00:00+00' where chave = 'sem_espera_ate';
-- Desligar:  update arquivo_internal.config set valor = '1970-01-01' where chave = 'sem_espera_ate';

create table if not exists arquivo_internal.config (
  chave text primary key,
  valor timestamptz not null
);
revoke all on arquivo_internal.config from public, anon, authenticated;
alter table arquivo_internal.config enable row level security;
insert into arquivo_internal.config (chave, valor) values ('sem_espera_ate', '1970-01-01') on conflict (chave) do nothing;

create or replace function arquivo_internal.sem_espera()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select valor > now() from arquivo_internal.config where chave = 'sem_espera_ate'), false);
$$;
revoke all on function arquivo_internal.sem_espera() from public, anon, authenticated;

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
  v_livre boolean := arquivo_internal.sem_espera();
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

  if p_desafio > 1 and (v_solved & (1 << (p_desafio - 2))) = 0 then
    return json_build_object('certa', false, 'espera', 0);
  end if;

  if (v_solved & (1 << (p_desafio - 1))) <> 0 then
    return json_build_object('certa', arquivo_internal.resposta_certa(p_desafio, v_resposta), 'espera', 0);
  end if;

  if p_desafio = 5 then
    if not v_livre and exists (select 1 from arquivo_internal.penalidade_foto where id = 1 and ate > now()) then
      return json_build_object('certa', false, 'espera', 0, 'penalidade', public.arquivo_penalidade_foto());
    end if;
    v_digitos := regexp_replace(v_resposta, '\D', '', 'g');
    if arquivo_internal.resposta_certa(5, v_digitos) then
      return json_build_object('certa', true, 'espera', 0);
    end if;
    if v_livre then
      return json_build_object('certa', false, 'espera', 0, 'livre', true);
    end if;
    insert into arquivo_internal.tentativas_foto (jogador, tentativa) values (v_nome, left(v_resposta, 40));
    update arquivo_internal.penalidade_foto
       set jogador = v_nome, tentativa = left(v_resposta, 40), ate = now() + interval '24 hours'
     where id = 1;
    return json_build_object('certa', false, 'espera', 0, 'penalidade', public.arquivo_penalidade_foto());
  end if;

  if not v_livre then
    v_espera := public.arquivo_espera(p_desafio);
    if v_espera > 0 then
      return json_build_object('certa', false, 'espera', v_espera);
    end if;
  end if;

  if arquivo_internal.resposta_certa(p_desafio, v_resposta) then
    return json_build_object('certa', true, 'espera', 0);
  end if;

  if v_livre then
    return json_build_object('certa', false, 'espera', 0, 'livre', true);
  end if;

  insert into arquivo_internal.espera (jogador, desafio, ate)
  values (v_id, p_desafio, now() + interval '10 minutes')
  on conflict (jogador, desafio) do update set ate = excluded.ate;
  return json_build_object('certa', false, 'espera', 600);
end;
$$;

revoke all on function public.arquivo_tentar(integer, text) from public;
grant execute on function public.arquivo_tentar(integer, text) to anon;
