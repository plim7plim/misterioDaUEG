"use strict";

const scoreboardUrl = "https://mkuzwwnjqpsbgwoejfdt.supabase.co/rest/v1/arquivo_players";
const publicKey = "sb_publishable_gWgz5JCF-No5Vel60Ze6Ew_4rsNLXlA";
const playerIdKey = "arquivo7-placar-id";
const playerTokenKey = "arquivo7-placar-token";
const spotifyAnswerKey = "arquivo7-resposta-spotify";
const expectedAnswer = "https://ueg07.vercel.app/fita/";
const binaryForm = document.querySelector("#binary-form");
const binaryAnswer = document.querySelector("#binary-answer");
const binaryStatus = document.querySelector("#binary-status");
let solvedAnswer = readPlayerSetting(spotifyAnswerKey) === expectedAnswer ? expectedAnswer : "";
const scoreTable = document.querySelector("#score-rows");
const scoreStatus = document.querySelector("#score-status");
const registerStatus = document.querySelector("#register-status");
const registerButton = document.querySelector("#register-player");

function playerIdentity() {
  const id = readPlayerSetting(playerIdKey) || crypto.randomUUID();
  const token = readPlayerSetting(playerTokenKey) || crypto.randomUUID();
  savePlayerSetting(playerIdKey, id);
  savePlayerSetting(playerTokenKey, token);
  return { id, token };
}

async function syncPlayer(nickname) {
  const { id, token } = playerIdentity();
  const response = await fetch(scoreboardUrl + "?on_conflict=id", {
    method: "POST",
    headers: {
      apikey: publicKey,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
      "x-arquivo-player": token,
      "x-arquivo-answer": solvedAnswer,
    },
    body: JSON.stringify({
      id,
      nickname,
      solved: Number(Boolean(solvedAnswer)),
    }),
  });
  if (!response.ok) throw new Error("Não foi possível salvar o jogador.");
}

function renderScores(scores) {
  const rows = scores.map(({ nickname, solved }) => {
    const row = document.createElement("tr");
    const name = document.createElement("th");
    name.scope = "row";
    name.textContent = nickname;
    row.append(name);

    let completed = 0;
    for (let challenge = 0; challenge < 7; challenge += 1) {
      const cell = document.createElement("td");
      const complete = Boolean(solved & (1 << challenge));
      cell.textContent = complete ? "\u2713" : "\u00b7";
      cell.setAttribute("aria-label", complete ? "Concluído" : "Pendente");
      completed += Number(complete);
      row.append(cell);
    }
    const total = document.createElement("td");
    total.textContent = completed + "/7";
    row.append(total);
    return row;
  });
  scoreTable.replaceChildren(...rows);
}

async function refreshScores() {
  try {
    const scores = [];
    const pageSize = 100;
    for (let offset = 0; ; offset += pageSize) {
      const query = "?select=nickname,solved,joined_at&order=solved.desc,joined_at.asc,id.asc"
        + "&limit=" + pageSize + "&offset=" + offset;
      const response = await fetch(scoreboardUrl + query, {
        headers: { apikey: publicKey },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Placar indisponível.");
      const page = await response.json();
      scores.push(...page);
      if (page.length < pageSize) break;
    }
    renderScores(scores);
    scoreStatus.textContent = scores.length ? "" : "Nenhum jogador no placar ainda.";
  } catch {
    scoreStatus.textContent = "Placar indisponível no momento. Tentando novamente.";
  }
}

form.addEventListener("submit", async () => {
  if (!player.value.trim() || registerButton.disabled) return;
  registerButton.disabled = true;
  registerStatus.textContent = "Salvando no placar...";
  try {
    await syncPlayer(player.value.trim());
    registerStatus.textContent = "Apelido salvo no placar.";
    await refreshScores();
  } catch {
    registerStatus.textContent = "Não foi possível salvar. Tente novamente.";
  } finally {
    registerButton.disabled = false;
  }
});

async function initializeScores() {
  if (solvedAnswer && player.value.trim() &&
      readPlayerSetting(playerIdKey) && readPlayerSetting(playerTokenKey)) {
    try {
      await syncPlayer(player.value.trim());
    } catch {
      registerStatus.textContent = "Progresso pendente. Confirme seu apelido para tentar de novo.";
    }
  }
  await refreshScores();
  window.setInterval(refreshScores, 15000);
}

function markSpotifySolved() {
  const challenge = document.querySelector("#spotify-challenge");
  challenge.setAttribute("data-complete", "");
  challenge.querySelector(".challenge-status").textContent = "Conclu\u00eddo";
  document.querySelector("#challenge-count").textContent = "1 / 7";
  document.querySelector("#answer-row").hidden = true;
  document.querySelector("#challenge").hidden = true;
}

binaryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const answer = binaryAnswer.value.trim();
  if (answer !== expectedAnswer && answer + "/" !== expectedAnswer) {
    binaryStatus.textContent = "Resposta incorreta. Confira o texto que saiu do bin\u00e1rio.";
    binaryAnswer.focus();
    return;
  }

  solvedAnswer = expectedAnswer;
  savePlayerSetting(spotifyAnswerKey, solvedAnswer);
  markSpotifySolved();
  if (!player.value.trim() || !readPlayerSetting(playerIdKey) || !readPlayerSetting(playerTokenKey)) {
    registerStatus.textContent = "Resposta correta. Entre no placar para registrar o ponto.";
    return;
  }

  try {
    await syncPlayer(player.value.trim());
    registerStatus.textContent = "";
    await refreshScores();
  } catch {
    registerStatus.textContent = "Resposta correta. Confirme seu apelido para tentar salvar novamente.";
  }
});

if (solvedAnswer) markSpotifySolved();
initializeScores();
