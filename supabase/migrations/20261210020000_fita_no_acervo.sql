-- A faixa com a palavra do espectrograma saiu do miniplayer e virou a fita de V. no capítulo 5 dos acervos.
-- Só a terceira dica do enigma 6 muda de texto; a resposta continua a mesma.

update arquivo_internal.dicas
   set texto = 'A palavra não se ouve, se vê. Baixe a fita de V. nos acervos e abra num espectrograma (Audacity: menu da faixa, Espectrograma). Olhe no alto.'
 where desafio = 6 and nivel = 3;
