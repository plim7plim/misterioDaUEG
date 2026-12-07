
create schema if not exists arquivo_internal;
revoke all on schema arquivo_internal from public;

create function arquivo_internal.keep_solved()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.solved := new.solved | old.solved;
  return new;
end;
$$;

create table public.arquivo_players (
  id uuid primary key,
  nickname text not null check (nickname = btrim(nickname) and char_length(nickname) between 1 and 32),
  solved integer not null check (solved between 0 and 1),
  owner_digest bytea not null default sha256(convert_to(
    (current_setting('request.headers', true)::jsonb ->> 'x-arquivo-player'), 'UTF8')),
  joined_at timestamptz not null default now()
);

create trigger preserve_solved before update on public.arquivo_players
for each row execute function arquivo_internal.keep_solved();

alter table public.arquivo_players enable row level security;
revoke all on public.arquivo_players from public, anon, authenticated;
grant select (id, nickname, solved, joined_at), insert (id, nickname, solved),
  update (id, nickname, solved) on public.arquivo_players to anon;

create policy public_scores on public.arquivo_players for select to anon using (true);
create policy create_player on public.arquivo_players for insert to anon with check (
  coalesce(length(current_setting('request.headers', true)::jsonb ->> 'x-arquivo-player'), 0) = 36
);
create policy update_own_player on public.arquivo_players for update to anon
using (owner_digest = sha256(convert_to(current_setting('request.headers', true)::jsonb ->> 'x-arquivo-player', 'UTF8')))
with check (owner_digest = sha256(convert_to(current_setting('request.headers', true)::jsonb ->> 'x-arquivo-player', 'UTF8')));
