-- Dicas em degraus (checkpoint). Cada enigma (1 a 6) tem 3 dicas.
-- Uma dica libera para todos quando: (a) a soma dos erros de todos os jogadores naquele enigma
-- chega ao minimo do degrau E (b) pelo menos 3 jogadores estao presos nele
-- (presos = ja erraram o enigma e ainda nao resolveram).
-- Com o modo de teste ligado (sem_espera_ate no futuro) os minimos caem: 3, 6 e 9 erros e 1 jogador.
-- Ajustar um minimo:  update arquivo_internal.dicas set erros_min = 30 where desafio = 3 and nivel = 2;

create table if not exists arquivo_internal.erros (
  jogador uuid not null references public.arquivo_players(id) on delete cascade,
  desafio integer not null,
  qtd integer not null default 0,
  primary key (jogador, desafio)
);
revoke all on arquivo_internal.erros from public, anon, authenticated;
alter table arquivo_internal.erros enable row level security;

create table if not exists arquivo_internal.dicas (
  desafio integer not null,
  nivel integer not null,
  erros_min integer not null,
  texto text not null,
  primary key (desafio, nivel)
);
revoke all on arquivo_internal.dicas from public, anon, authenticated;
alter table arquivo_internal.dicas enable row level security;

create or replace function arquivo_internal.registrar_erro(p_jogador uuid, p_desafio integer)
returns void
language sql security definer set search_path = ''
as $$
  insert into arquivo_internal.erros as e (jogador, desafio, qtd) values (p_jogador, p_desafio, 1)
  on conflict (jogador, desafio) do update set qtd = e.qtd + 1;
$$;
revoke all on function arquivo_internal.registrar_erro(uuid, integer) from public, anon, authenticated;

delete from arquivo_internal.dicas;
insert into arquivo_internal.dicas (desafio, nivel, erros_min, texto) values
  (1, 1, 20, 'O endereço está escrito em binário, na descrição da playlist.'),
  (1, 2, 40, 'Cada letra é um grupo de 8 zeros e uns. Cole o binário em um conversor de binário para texto.'),
  (1, 3, 60, 'O resultado é um endereço de internet completo, que começa com https://. Digite o endereço inteiro.'),
  (2, 1, 20, 'A tela mostra pouco. Abra o código-fonte da página (Ctrl+U, ou clique direito e "Ver código-fonte").'),
  (3, 1, 20, 'O olho do 7enigmas não é só enfeite. Clique nele.'),
  (3, 2, 40, 'Compare o registro do capítulo 2 dos acervos com a cópia que o olho revela: nomes, datas e assinatura mudaram.'),
  (4, 1, 20, '**Cesar**, o grande imperador romano, conseguia mascarar suas cartas de um jeito...'),
  (6, 1, 20, 'Um mesmo símbolo marca os três números. Procure ◈ nas cartas e nos documentos dos acervos.'),
  (6, 2, 40, 'A ordem importa, e cada número tem dois dígitos: noites, fotografias, fichas. Junte os três, nessa ordem, num código de seis dígitos.');

create or replace function public.arquivo_dicas()
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
  v_id uuid;
  v_solved integer;
  v_teste boolean := arquivo_internal.sem_espera();
  v_presos_min integer;
  v_resultado json;
begin
  select p.id, p.solved into v_id, v_solved
  from public.arquivo_players p
  where p.owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'));
  if v_id is null then
    return '[]'::json;
  end if;

  v_presos_min := case when v_teste then 1 else 3 end;

  select coalesce(json_agg(r order by r.desafio), '[]'::json) into v_resultado
  from (
    select
      d.desafio,
      t.erros,
      t.presos,
      v_presos_min as presos_min,
      (
        select json_agg(json_build_object(
          'nivel', x.nivel,
          'erros_min', x.em,
          'liberada', (t.erros >= x.em and t.presos >= v_presos_min),
          'texto', case when t.erros >= x.em and t.presos >= v_presos_min then x.texto end
        ) order by x.nivel)
        from (
          select di.nivel, di.texto,
                 case when v_teste then di.nivel * 3 else di.erros_min end as em
          from arquivo_internal.dicas di
          where di.desafio = d.desafio
        ) x
      ) as niveis
    from generate_series(1, 6) as d(desafio)
    cross join lateral (
      select
        coalesce((select sum(e.qtd) from arquivo_internal.erros e where e.desafio = d.desafio), 0)::integer as erros,
        (select count(*) from arquivo_internal.erros e
           join public.arquivo_players p on p.id = e.jogador
          where e.desafio = d.desafio and e.qtd > 0
            and (p.solved & (1 << (d.desafio - 1))) = 0)::integer as presos
    ) t
    where (d.desafio = 1 or (v_solved & (1 << (d.desafio - 2))) <> 0)
      and (v_solved & (1 << (d.desafio - 1))) = 0
  ) r;
  return v_resultado;
end;
$$;
revoke all on function public.arquivo_dicas() from public;
grant execute on function public.arquivo_dicas() to anon;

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
    perform arquivo_internal.registrar_erro(v_id, 5);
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

  perform arquivo_internal.registrar_erro(v_id, p_desafio);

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
