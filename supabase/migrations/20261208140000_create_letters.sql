
-- Cada desafio concluído libera uma carta e uma sequência de números.
-- As sete sequências, juntas e na ordem, são a chave da carta final.
-- O conteúdo (códigos e textos) NÃO fica nas migrações: é inserido à parte, com supabase/seed-cartas.sql
-- (arquivo local, fora do git).

create table arquivo_internal.cartas (
  numero integer primary key check (numero between 1 and 7),
  codigo text not null check (codigo ~ '^[0-9]+$'),
  texto text not null
);

create table arquivo_internal.carta_final (
  id integer primary key default 1 check (id = 1),
  texto text not null
);

revoke all on arquivo_internal.cartas, arquivo_internal.carta_final from public, anon, authenticated;

-- Devolve a carta e a sequência do desafio, só para quem já o concluiu (identificado pelo nome, como no resto do jogo).
create function public.arquivo_carta(p_numero integer)
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare
  headers jsonb := coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb);
  carta record;
begin
  select c.codigo, c.texto into carta
  from arquivo_internal.cartas c
  join public.arquivo_players p
    on p.owner_digest = sha256(convert_to(coalesce(headers ->> 'x-arquivo-player', ''), 'UTF8'))
  where c.numero = p_numero
    and (p.solved & (1 << (c.numero - 1))) <> 0;
  if not found then
    return null;
  end if;
  return json_build_object('codigo', carta.codigo, 'texto', carta.texto);
end;
$$;

-- Abre a carta final para quem informar as sete sequências, em ordem (qualquer separador é ignorado).
create function public.arquivo_carta_final(p_codigo text)
returns text
language plpgsql stable security definer set search_path = ''
as $$
declare
  esperado text;
begin
  if (select count(*) from arquivo_internal.cartas) <> 7 then
    return null;
  end if;
  select string_agg(codigo, '' order by numero) into esperado from arquivo_internal.cartas;
  if regexp_replace(coalesce(p_codigo, ''), '\D', '', 'g') is distinct from esperado then
    return null;
  end if;
  return (select texto from arquivo_internal.carta_final where id = 1);
end;
$$;

revoke all on function public.arquivo_carta(integer), public.arquivo_carta_final(text) from public;
grant execute on function public.arquivo_carta(integer), public.arquivo_carta_final(text) to anon;
