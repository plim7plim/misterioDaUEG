-- Desafio 5 (O Informante) em fragmentos: a foto escura e cortada em 3 faixas e cada jogador recebe so uma
-- (sorteada pelo id dele). O codigo so se monta juntando as faixas com colegas. Quem fica sozinho recebe as
-- outras duas depois de 45 minutos (30 segundos com o modo de teste ligado).
-- Os caminhos das imagens NAO ficam aqui: vao em supabase/seed-fragmentos.sql (arquivo local, fora do git).

create table if not exists arquivo_internal.fragmentos (
  numero integer primary key check (numero between 1 and 3),
  caminho text not null
);

create table if not exists arquivo_internal.fragmentos_visto (
  jogador uuid primary key,
  desde timestamptz not null default now()
);

revoke all on arquivo_internal.fragmentos, arquivo_internal.fragmentos_visto from public, anon, authenticated;
alter table arquivo_internal.fragmentos enable row level security;
alter table arquivo_internal.fragmentos_visto enable row level security;

-- Devolve a faixa do jogador: {numero, total, caminho, extras_em (segundos), extras [{numero, caminho}]}.
-- So para quem ja concluiu o desafio 4 (o 5 esta aberto ou concluido). Para os demais, null.
create or replace function public.arquivo_fragmento()
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
  v_id uuid;
  v_solved integer;
  v_numero integer;
  v_desde timestamptz;
  v_faltam integer;
  v_espera interval;
begin
  select p.id, p.solved into v_id, v_solved
  from public.arquivo_players p
  where p.owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'));
  if v_id is null or (v_solved & 8) = 0 then
    return null;
  end if;

  v_numero := 1 + (get_byte(sha256(convert_to(v_id::text, 'UTF8')), 0) % 3);

  insert into arquivo_internal.fragmentos_visto (jogador) values (v_id) on conflict (jogador) do nothing;
  select f.desde into v_desde from arquivo_internal.fragmentos_visto f where f.jogador = v_id;

  v_espera := case when arquivo_internal.sem_espera() then interval '30 seconds' else interval '45 minutes' end;
  v_faltam := greatest(0, ceil(extract(epoch from (v_desde + v_espera - now())))::integer);

  return json_build_object(
    'numero', v_numero,
    'total', 3,
    'caminho', (select f.caminho from arquivo_internal.fragmentos f where f.numero = v_numero),
    'extras_em', v_faltam,
    'extras', case when v_faltam = 0 then
        (select coalesce(json_agg(json_build_object('numero', f.numero, 'caminho', f.caminho) order by f.numero), '[]'::json)
         from arquivo_internal.fragmentos f where f.numero <> v_numero)
      end);
end;
$$;

revoke all on function public.arquivo_fragmento() from public;
grant execute on function public.arquivo_fragmento() to anon;
