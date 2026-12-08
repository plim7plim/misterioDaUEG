-- Presença: cada página aberta avisa a cada 30 s que o jogador está online.
-- O placar mostra uma bolinha verde (visto há pouco) ou cinza (offline).

alter table public.arquivo_players add column if not exists ultimo_visto timestamptz;
grant select (ultimo_visto) on public.arquivo_players to anon;

create or replace function public.arquivo_presenca()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
begin
  update public.arquivo_players
     set ultimo_visto = now()
   where owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'));
end;
$$;

revoke all on function public.arquivo_presenca() from public;
grant execute on function public.arquivo_presenca() to anon;
