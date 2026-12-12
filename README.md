# Arquivo 7 | UEG

Arquivo 7 é um jogo de investigação digital criado para a semana de recepção dos calouros da UEG em Itaberaí. A história é ficcional e a investigação pode ser feita pelo navegador.

- [Jogar Arquivo 7](https://misteriodaueg.vercel.app/)
- [Ouvir a playlist do primeiro enigma](https://open.spotify.com/playlist/5DWTXFVwRyTyEuCkQ2ZUPk)

## Como jogar

Entre com seu apelido e comece pela playlist. Confira a descrição dela para encontrar a primeira pista. Use a tela **7enigmas** para enviar a resposta.

O enigma atual fica em destaque abaixo do Olho. Ao resolver um arquivo, você libera o próximo enigma e recebe uma carta e uma sequência numérica. Os [acervos](https://misteriodaueg.vercel.app/acervos/) reúnem fotos, gravações e documentos da investigação. A página [cartas](https://misteriodaueg.vercel.app/cartas/) guarda as cartas recuperadas e as sequências que você vai usar no final.

O próximo enigma pode ser lido assim que aparece. Quando há um intervalo entre arquivos, o contador mostra quanto falta para enviar a resposta. As dicas aparecem conforme o tempo de investigação. O placar público mostra o apelido e o progresso. Use o mesmo apelido para retomar a partida em outro aparelho.

## Desenvolvimento local

O site usa HTML, CSS e JavaScript, com hospedagem na Vercel e validação de respostas e progresso no Supabase.

Na raiz do repositório, inicie um servidor estático com um dos comandos abaixo:

```sh
python -m http.server 8765 --bind 127.0.0.1
```

```sh
npx --yes http-server@14.1.1 . -a 127.0.0.1 -p 8765 -c-1
```

Abra [http://127.0.0.1:8765/](http://127.0.0.1:8765/). A configuração padrão usa o banco publicado. Para testar respostas e gravar progresso sem afetar partidas reais, use um projeto Supabase separado.

1. Aplique as migrações de [`supabase/migrations`](supabase/migrations/) na ordem dos nomes.
2. Aponte a URL e a chave publicável em [`comum.js`](comum.js) para o banco de teste.
3. Carregue as cópias privadas de `supabase/seed-respostas.sql` e `supabase/seed-cartas.sql` para habilitar a validação das respostas e a abertura das cartas. Esses arquivos ficam fora do Git.

Nenhuma chave de serviço do Supabase é necessária no navegador.

## Créditos e licença

Veja os [créditos do jogo](https://misteriodaueg.vercel.app/creditos/). O código do projeto está sob a [licença MIT](LICENSE).
