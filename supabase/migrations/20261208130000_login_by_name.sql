
-- O nome do jogador passa a ser a chave de acesso: quem informa o mesmo nome volta ao mesmo cadastro.
-- O nome deixa de poder ser alterado depois de registrado.

alter table public.arquivo_players
  add column nickname_key text generated always as (lower(nickname)) stored;
create unique index arquivo_players_nickname_key_idx on public.arquivo_players (nickname_key);

-- A chave enviada pelo navegador é o SHA-256 (hex) do nome em minúsculas.
-- Cadastros antigos passam a responder ao nome em vez do token que ficava no navegador.
update public.arquivo_players
set owner_digest = sha256(convert_to(
  encode(sha256(convert_to(lower(nickname), 'UTF8')), 'hex'), 'UTF8'));

revoke update (id, nickname) on public.arquivo_players from anon;
grant select (nickname_key) on public.arquivo_players to anon;

drop policy create_player on public.arquivo_players;
create policy create_player on public.arquivo_players for insert to anon with check (
  (current_setting('request.headers', true)::jsonb ->> 'x-arquivo-player')
    = encode(sha256(convert_to(lower(nickname), 'UTF8')), 'hex')
);
