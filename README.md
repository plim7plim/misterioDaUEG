# Arquivo 7 | UEG

Jogo de sete enigmas para a semana de calouros da UEG em Itaberaí.

- [Site publicado](https://misteriodaueg.vercel.app/)
- [Playlist do primeiro desafio](https://open.spotify.com/playlist/5DWTXFVwRyTyEuCkQ2ZUPk)
- [Capa da playlist](assets/capa-spotify.png)

## Como funciona

O primeiro desafio começa na descrição da playlist. O jogador decifra o binário e envia o endereço encontrado no formulario do site. A visita ao endereço, por si so, não concede o ponto. O segundo desafio fica escondido no código da própria página; a resposta é conferida só pelo servidor. O terceiro desafio compara duas versões de um registro: a adulterada está nos acervos e a original fica atrás do olho do 7enigmas (`/original/`). O quarto desafio é digital: o olho do site fechado mostra a chave de uma cifra de César, e o texto cifrado está escrito no PDF original. Os desafios 5 a 7 ainda estão a revelar.

O placar registra o apelido escolhido pelo jogador e os desafios concluídos. O login é só pelo nome: quem informa um nome já registrado (sem diferenciar maiúsculas) volta ao mesmo cadastro e recupera o progresso em qualquer aparelho. O nome não pode ser trocado depois de registrado. A leitura do placar é pública.

## Desenvolvimento

Sirva a pasta do projeto com um servidor estático. Por exemplo:

```sh
python -m http.server 8765
```

Abra [a tela de login](http://localhost:8765/), [a tela dos 7enigmas](http://localhost:8765/desafios/), [a tela dos acervos](http://localhost:8765/acervos/), [a tela das cartas](http://localhost:8765/cartas/) ou [a rota complementar da fita](http://localhost:8765/fita/). O placar usa o banco publicado. Para testar gravações com um banco separado, aplique as migrações em `supabase/migrations` (na ordem dos nomes) e troque o endpoint e a chave publicável em `comum.js`. As respostas dos desafios não ficam no navegador: o JavaScript manda cada tentativa para `arquivo_tentar` e o servidor responde certo ou errado (e aplica a espera). As impressões digitais (hashes) ficam na tabela privada `arquivo_internal.respostas`, preenchida por `supabase/seed-respostas.sql`, que não vai para o git. Depois de aplicar as migrações, rode esse seed no SQL Editor; antes dele toda resposta é recusada. Se mudar uma resposta (por exemplo, o endereço público da pista), troque o hash no seed e recodifique a descrição da playlist.

O deploy atual na Vercel serve HTML e JavaScript estáticos. Nenhuma chave de serviço do Supabase é necessária no navegador.

## Cartas

Cada desafio concluído libera uma carta e uma sequência de números, lidas na tela `/cartas/` (`cartas.js`). A tela `/acervos/` (`acervos.js`) abre um capítulo por enigma resolvido, com a carta, fotos (pastas `acervos/1` a `acervos/7`, veja `acervos/README.md`) e documentos de texto. A tela `/desafios/` mostra só os 7 enigmas e o placar; as sete juntas abrem a carta final. O conteúdo fica no banco (tabelas privadas e duas funções em `supabase/migrations`). Os textos e códigos são inseridos com `supabase/seed-cartas.sql`, que não vai para o git.
