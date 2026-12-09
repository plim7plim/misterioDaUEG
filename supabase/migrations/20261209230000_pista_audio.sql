-- Enigma 6 vira pista dupla: o código de seis dígitos + uma palavra escondida no espectrograma
-- da faixa 06 do player. O navegador manda "codigo:palavra" e o servidor confere o conjunto,
-- sem dizer qual das duas partes errou. O hash novo fica em supabase/seed-efemero.sql (fora do git).
-- Esta migração só acrescenta a terceira dica do enigma 6.

delete from arquivo_internal.dicas where desafio = 6 and nivel = 3;
insert into arquivo_internal.dicas (desafio, nivel, erros_min, texto) values
  (6, 3, 60, 'A palavra não se ouve, se vê. Baixe as faixas do player e abra cada uma num espectrograma (Audacity: menu da faixa, Espectrograma). Olhe no alto.');
