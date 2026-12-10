-- Enigma 3 mais difícil: a cópia original não abre mais com um clique no olho, e a resposta
-- passa a juntar a data original e quem assinava o registro ("data:nome", sem artigo).
-- O hash novo fica em supabase/seed-enigma3.sql (fora do git). Rode esta migração e o seed
-- só depois que o site novo estiver no ar, senão o enigma 3 fica sem solução no site antigo.
-- Quem já resolveu o 3 continua com o ponto (o progresso fica no banco).

update arquivo_internal.dicas
   set texto = 'O Olho guarda o que foi apagado, mas não abre para qualquer um. Quem insiste é atendido.'
 where desafio = 3 and nivel = 1;

update arquivo_internal.dicas
   set texto = 'Compare a cópia que o Olho guarda com o registro do capítulo 2 dos acervos: a data não foi a única coisa trocada. Olhe também quem assina.'
 where desafio = 3 and nivel = 2;
