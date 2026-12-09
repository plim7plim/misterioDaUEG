-- Contador público de erros: por enigma (1 a 6) e por jogador. Só aparecem jogadores com pelo menos 1 erro.
create or replace function public.arquivo_erros()
returns json
language sql stable security definer set search_path = ''
as $$
  select json_build_object(
    'jogadores', coalesce((
      select json_agg(j order by j.total desc, j.nickname)
      from (
        select p.nickname,
               coalesce(sum(e.qtd) filter (where e.desafio = 1), 0)::integer as e1,
               coalesce(sum(e.qtd) filter (where e.desafio = 2), 0)::integer as e2,
               coalesce(sum(e.qtd) filter (where e.desafio = 3), 0)::integer as e3,
               coalesce(sum(e.qtd) filter (where e.desafio = 4), 0)::integer as e4,
               coalesce(sum(e.qtd) filter (where e.desafio = 5), 0)::integer as e5,
               coalesce(sum(e.qtd) filter (where e.desafio = 6), 0)::integer as e6,
               sum(e.qtd)::integer as total
        from arquivo_internal.erros e
        join public.arquivo_players p on p.id = e.jogador
        where e.qtd > 0
        group by p.id, p.nickname
      ) j
    ), '[]'::json),
    'totais', (
      select json_agg(coalesce(t.q, 0) order by d.n)
      from generate_series(1, 6) as d(n)
      left join (
        select desafio, sum(qtd)::integer as q from arquivo_internal.erros group by desafio
      ) t on t.desafio = d.n
    )
  );
$$;
revoke all on function public.arquivo_erros() from public;
grant execute on function public.arquivo_erros() to anon;
