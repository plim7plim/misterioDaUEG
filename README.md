# Arquivo 7 | UEG

Jogo de sete enigmas para a semana de calouros da UEG em Itaberaí.

- [Site publicado](https://ueg07.vercel.app/)
- [Playlist do primeiro desafio](https://open.spotify.com/playlist/5DWTXFVwRyTyEuCkQ2ZUPk)
- [Capa da playlist](assets/capa-spotify.png)

## Como funciona

O primeiro desafio começa na descrição da playlist. O jogador decifra o binário e envia o endereço encontrado no formulario do site. A visita ao endereço, por si so, não concede o ponto. Os desafios 2 a 7 ainda estão a revelar.

O placar registra o apelido escolhido pelo jogador e os desafios concluídos. O navegador guarda a identificação para atualizar o mesmo cadastro nas próximas visitas. A leitura do placar é pública.

## Desenvolvimento

Sirva a pasta do projeto com um servidor estático. Por exemplo:

```sh
python -m http.server 8765
```

Abra [a página local](http://localhost:8765/) ou [a rota da primeira pista](http://localhost:8765/fita/). O placar usa o banco publicado. Para testar gravações com um banco separado, aplique as migrações em `supabase/migrations` e troque o endpoint e a chave publicável em `placar.js`. A resposta esperada é validada pelo JavaScript e pelo banco. Se mudar o endereço publico da pista, atualize a resposta nos dois lugares e recodifique a descrição da playlist.

O deploy atual na Vercel serve HTML e JavaScript estáticos. Nenhuma chave de serviço do Supabase é necessária no navegador.
