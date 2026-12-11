"use strict";

const restUrl = "https://mkuzwwnjqpsbgwoejfdt.supabase.co/rest/v1";
const scoreboardUrl = restUrl + "/arquivo_players";
const publicKey = "sb_publishable_gWgz5JCF-No5Vel60Ze6Ew_4rsNLXlA";

const storageKeys = {
  welcome: "arquivo7-boas-vindas",
  player: "arquivo7-jogador",
  session: "arquivo7-sessao",
  spotify: "arquivo7-resposta-spotify",
  recording: "arquivo7-resposta-gravacao",
  original: "arquivo7-resposta-original",
  blindSpot: "arquivo7-resposta-ponto-cego",
  informant: "arquivo7-resposta-informante",
  trap: "arquivo7-resposta-armadilha",
  finalLetter: "arquivo7-carta-final",
};

function readSetting(key) {
  try { return localStorage.getItem(key); }
  catch { return null; }
}

function saveSetting(key, value) {
  try { localStorage.setItem(key, value); }
  catch { /* O jogo continua funcionando sem armazenamento do navegador. */ }
}

function removeSetting(key) {
  try { localStorage.removeItem(key); }
  catch { /* Sem armazenamento, não há o que remover. */ }
}

function cleanName(text) {
  return text.trim().replace(/\s+/g, " ");
}

async function sha256Hex(text) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// O nome em minúsculas, em hash, é a chave de acesso. Hash porque cabeçalhos HTTP não aceitam qualquer caractere.
async function accessKey(name) {
  return sha256Hex(name.toLowerCase());
}

// proofs: respostas guardadas neste navegador, enviadas ao banco só para validar pontos novos.
async function ownerHeaders(name, proofs = {}) {
  return {
    apikey: publicKey,
    "Content-Type": "application/json",
    "x-arquivo-player": await accessKey(name),
    "x-arquivo-answer": proofs.first || "",
    "x-arquivo-answer-2": proofs.second || "",
    "x-arquivo-answer-3": proofs.third || "",
    "x-arquivo-answer-4": proofs.fourth || "",
    "x-arquivo-answer-5": proofs.fifth || "",
    "x-arquivo-answer-6": proofs.sixth || "",
    "x-arquivo-answer-7": proofs.seventh || "",
  };
}

async function findPlayer(name) {
  const query = "?select=id,nickname,solved&limit=1&nickname_key=eq."
    + encodeURIComponent(name.toLowerCase());
  const response = await fetch(scoreboardUrl + query, {
    headers: { apikey: publicKey },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível procurar o jogador.");
  const rows = await response.json();
  return rows[0] || null;
}

// Devolve false quando o nome já existe (outra pessoa registrou no mesmo instante).
async function createPlayer(id, name) {
  const response = await fetch(scoreboardUrl, {
    method: "POST",
    headers: { ...await ownerHeaders(name), Prefer: "return=minimal" },
    body: JSON.stringify({ id, nickname: name, solved: 0 }),
  });
  if (response.status === 409) return false;
  if (!response.ok) throw new Error("Não foi possível registrar o jogador.");
  return true;
}

async function pushProgress(account, solved, proofs) {
  const response = await fetch(scoreboardUrl + "?id=eq." + encodeURIComponent(account.id), {
    method: "PATCH",
    headers: { ...await ownerHeaders(account.name, proofs), Prefer: "return=minimal" },
    body: JSON.stringify({ solved }),
  });
  if (!response.ok) throw new Error("Não foi possível salvar o progresso.");
}

// Sai do jogo neste aparelho. O progresso continua guardado no banco e volta ao entrar com o mesmo nome.
function leaveGame() {
  for (const key of ["session", "player", "spotify", "recording", "original", "blindSpot", "informant", "trap", "finalLetter"]) removeSetting(storageKeys[key]);
}

// Carta e sequência de um desafio já concluído. O servidor só entrega a quem concluiu (null caso contrário).
async function fetchLetter(name, number) {
  const response = await fetch(restUrl + "/rpc/arquivo_carta", {
    method: "POST",
    headers: await ownerHeaders(name),
    body: JSON.stringify({ p_numero: number }),
  });
  if (!response.ok) throw new Error("Não foi possível buscar a carta.");
  return response.json();
}

// Texto da carta final se a junção das sete sequências estiver certa; senão, null.
async function fetchFinalLetter(code, name) {
  const response = await fetch(restUrl + "/rpc/arquivo_carta_final", {
    method: "POST",
    headers: name ? await ownerHeaders(name) : { apikey: publicKey, "Content-Type": "application/json" },
    body: JSON.stringify({ p_codigo: code }),
  });
  if (!response.ok) throw new Error("Não foi possível abrir a carta final.");
  return response.json();
}

// Epílogo do clique de sete vezes no nome embaralhado: só quem concluiu o desafio 7 recebe o texto (null caso contrário).
async function fetchReveal(name) {
  const response = await fetch(restUrl + "/rpc/arquivo_revelar", {
    method: "POST",
    headers: await ownerHeaders(name),
    body: "{}",
  });
  if (!response.ok) throw new Error("Não foi possível revelar o código.");
  return response.json();
}

// Desafio 7 (A Verdade), em tres etapas. Quem confere tudo é o servidor; aqui só se pergunta e se envia.
// Estado: {etapa, espera, intro, enunciado, pecas, quadro, opcoes} ou {etapa: 4, revelacao}; null se os seis primeiros não foram concluídos.
async function fetchFinalState(name) {
  const response = await fetch(restUrl + "/rpc/arquivo_final_estado", {
    method: "POST",
    headers: await ownerHeaders(name),
    body: "{}",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível abrir o arquivo 7.");
  return response.json();
}

// Resultado: {ok, etapa, espera, mensagem, fim_ruim, codigo, revelacao}.
async function tryFinal(name, stage, answer, extra) {
  const response = await fetch(restUrl + "/rpc/arquivo_final_tentar", {
    method: "POST",
    headers: await ownerHeaders(name),
    body: JSON.stringify({ p_etapa: stage, p_resposta: answer, p_extra: extra || null }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível conferir a etapa.");
  return response.json();
}

// Penalidade compartilhada do enigma da foto: {jogador, tentativa, restante (segundos)} ou null.
async function fetchPhotoPenalty() {
  const response = await fetch(restUrl + "/rpc/arquivo_penalidade_foto", {
    method: "POST",
    headers: { apikey: publicKey, "Content-Type": "application/json" },
    body: "{}",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível ler a penalidade.");
  return response.json();
}

// Todas as tentativas erradas no enigma da foto, da mais nova para a mais antiga.
async function fetchPhotoAttempts() {
  const response = await fetch(restUrl + "/rpc/arquivo_tentativas_foto", {
    method: "POST",
    headers: { apikey: publicKey, "Content-Type": "application/json" },
    body: "{}",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível ler as tentativas.");
  return response.json();
}

// Espera por resposta errada nos desafios 1, 2, 3, 4 e 6: o banco guarda e devolve os segundos que faltam.
async function fetchWait(name, challenge) {
  const response = await fetch(restUrl + "/rpc/arquivo_espera", {
    method: "POST",
    headers: await ownerHeaders(name),
    body: JSON.stringify({ p_desafio: challenge }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível ler a espera.");
  return Number(await response.json()) || 0;
}

// Segundos que faltam para o enigma aceitar respostas (ele aparece na hora, mas só abre 15 min depois do anterior).
async function fetchOpening(name, challenge) {
  const response = await fetch(restUrl + "/rpc/arquivo_abertura", {
    method: "POST",
    headers: await ownerHeaders(name),
    body: JSON.stringify({ p_desafio: challenge }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível ler a abertura.");
  return Number(await response.json()) || 0;
}

// Contador público de erros: {jogadores: [{nickname, e1..e6, total}], totais: [6 números]}.
async function fetchErrors() {
  const response = await fetch(restUrl + "/rpc/arquivo_erros", {
    method: "POST",
    headers: { apikey: publicKey, "Content-Type": "application/json" },
    body: "{}",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Contador de erros indisponível.");
  return response.json();
}

// Foto escura do desafio 5, cortada em 3 faixas: cada jogador recebe a sua. {numero, total, caminho, extras_em (s), extras [{numero, caminho}]} ou null.
async function fetchFragment(name) {
  const response = await fetch(restUrl + "/rpc/arquivo_fragmento", {
    method: "POST",
    headers: await ownerHeaders(name),
    body: "{}",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível abrir o seu pedaço da foto.");
  return response.json();
}

// Registro de acesso do desafio 6: as horas em que o jogador resolveu cada arquivo, como o Curador as anotou.
// {jogador, linhas: [{desafio, titulo, quando, marca}]} ou null (so depois do desafio 5).
async function fetchRegistro(name) {
  const response = await fetch(restUrl + "/rpc/arquivo_registro", {
    method: "POST",
    headers: await ownerHeaders(name),
    body: "{}",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível abrir o registro de acesso.");
  return response.json();
}

// Dicas em degraus: lista, por enigma aberto e ainda não resolvido, os erros somados, os jogadores presos e as dicas já liberadas.
async function fetchHints(name) {
  const response = await fetch(restUrl + "/rpc/arquivo_dicas", {
    method: "POST",
    headers: await ownerHeaders(name),
    body: "{}",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível ler as dicas.");
  return response.json();
}

// Tenta a resposta de um desafio (1 a 6). Quem confere é o servidor: o navegador não guarda resposta nem hash.
// Devolve {certa, espera (segundos de espera por erro), penalidade (só no desafio 5)}.
async function tryAnswer(name, challenge, answer) {
  const response = await fetch(restUrl + "/rpc/arquivo_tentar", {
    method: "POST",
    headers: await ownerHeaders(name),
    body: JSON.stringify({ p_desafio: challenge, p_resposta: answer }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível conferir a resposta.");
  return response.json();
}

// Presença: avisa o placar a cada 30 s (com a aba visível) que este jogador está online.
(function presenca() {
  const name = readSetting(storageKeys.session);
  if (!name) return;
  async function avisar() {
    if (document.hidden) return;
    try {
      await fetch(restUrl + "/rpc/arquivo_presenca", {
        method: "POST",
        headers: await ownerHeaders(name),
        body: "{}",
      });
    } catch { /* sem rede: a próxima tentativa avisa de novo */ }
  }
  avisar();
  window.setInterval(avisar, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) avisar(); });
})();
