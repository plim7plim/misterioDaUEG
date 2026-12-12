"use strict";

(function challengesScreen() {
  const name = readSetting(storageKeys.session);
  // Cada tentativa errada soma 10 minutos de espera naquele enigma. A espera fica guardada por jogador,
  // e não some ao sair e entrar de novo.
  const waitStep = 10 * 60 * 1000;
  if (!name) {
    location.replace("/");
    return;
  }

  const playerName = document.querySelector("#player-name");
  const pageStatus = document.querySelector("#status");
  const binaryForm = document.querySelector("#binary-form");
  const binaryAnswer = document.querySelector("#binary-answer");
  const binaryStatus = document.querySelector("#binary-status");
  const recordingForm = document.querySelector("#gravacao-form");
  const recordingInput = document.querySelector("#gravacao-answer");
  const recordingStatus = document.querySelector("#gravacao-status");
  const originalForm = document.querySelector("#original-form");
  const originalInput = document.querySelector("#original-answer");
  const originalStatus = document.querySelector("#original-status");
  const originalSigner = document.querySelector("#original-responsavel");
  const blindForm = document.querySelector("#cego-form");
  const blindInput = document.querySelector("#cego-answer");
  const blindStatus = document.querySelector("#cego-status");
  const blindToggle = document.querySelector("#cego-fechar");
  const informantForm = document.querySelector("#informante-form");
  const informantInput = document.querySelector("#informante-answer");
  const informantStatus = document.querySelector("#informante-status");
  const trapForm = document.querySelector("#armadilha-form");
  const trapInput = document.querySelector("#armadilha-answer");
  const trapWord = document.querySelector("#armadilha-palavra");
  const trapStatus = document.querySelector("#armadilha-status");
  const scoreTable = document.querySelector("#score-rows");
  const scoreStatus = document.querySelector("#score-status");

  // Respostas guardadas neste navegador servem de prova ao banco quando um ponto novo é gravado.
  let solvedAnswer = "";
  let recordingAnswer = "";
  let originalAnswer = "";
  let blindAnswer = "";
  let informantAnswer = "";
  let trapAnswer = "";
  let finalAnswer = "";
  let decoyClicks = 0;
  let decoyRevealed = false;
  // Desafios concluídos, um bit por desafio (1 = desafio 1, 2 = desafio 2, 4 = desafio 3...). Vem das respostas locais e do banco.
  let solvedBits = 0;
  let account = null;

  playerName.textContent = name;
  document.querySelector("#logout").addEventListener("click", () => {
    leaveGame();
    if (window.irPara) window.irPara("/"); else location.href = "/";
  });

  function proofs() {
    return { first: solvedAnswer, second: recordingAnswer, third: originalAnswer, fourth: blindAnswer, fifth: informantAnswer, sixth: trapAnswer, seventh: finalAnswer };
  }

  // Enigmas já resolvidos podem ser reabertos: o enunciado e a resposta que o jogador deu ficam à mão.
  const reviewSpecs = [
    { bit: 1, note: "#spotify-note", form: "#binary-form", answer: () => solvedAnswer },
    { bit: 2, note: "#gravacao-note", form: "#gravacao-form", answer: () => recordingAnswer },
    { bit: 4, note: "#original-note", form: "#original-form", answer: () => originalAnswer },
    { bit: 8, note: "#cego-note", form: "#cego-form", answer: () => blindAnswer },
    { bit: 16, note: "#informante-note", form: "#informante-form", answer: () => informantAnswer },
    { bit: 32, note: "#armadilha-note", form: "#armadilha-form", answer: () => trapAnswer, registro: true },
  ];

  function attachReviews() {
    for (const spec of reviewSpecs) {
      if (!(solvedBits & spec.bit)) continue;
      const note = document.querySelector(spec.note);
      const form = document.querySelector(spec.form);
      if (!note || !form || note.dataset.review) continue;
      note.dataset.review = "1";
      const clone = form.cloneNode(true);
      clone.querySelector("#fragmento")?.remove();
      clone.querySelector("#registro-acesso")?.remove();
      clone.querySelectorAll(".answer-controls, .answer-status, button, input").forEach((node) => node.remove());
      clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
      clone.querySelectorAll("label").forEach((label) => label.removeAttribute("for"));
      clone.removeAttribute("id");
      const given = spec.answer().split(":").filter(Boolean).join(" \u00b7 ");
      const answerLine = document.createElement("p");
      answerLine.className = "review-answer";
      answerLine.textContent = given ? "Sua resposta: " + given : "Sua resposta não ficou guardada neste navegador.";
      const body = document.createElement("div");
      body.className = "review-body";
      const registryBox = document.createElement("div");
      registryBox.className = "registro-acesso";
      if (spec.registro) body.append(registryBox);
      body.append(clone, answerLine);
      const summary = document.createElement("summary");
      summary.textContent = "rever o enigma e a sua resposta";
      const details = document.createElement("details");
      details.append(summary, body);
      if (spec.registro) details.addEventListener("toggle", () => { if (details.open) renderRegistro(registryBox); }, { once: false });
      const cell = document.createElement("td");
      cell.colSpan = 3;
      cell.append(details);
      const row = document.createElement("tr");
      row.className = "review-row";
      row.append(cell);
      note.after(row);
    }
  }

  // Ao acertar, o formulario some em fade (so quando o jogador acabou de enviar nele; ao restaurar, some direto).
  function hideRow(row) {
    if (!row || row.hidden) return;
    const reduzido = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduzido || !row.contains(document.activeElement)) { row.hidden = true; return; }
    row.classList.add("some");
    window.setTimeout(() => { row.hidden = true; row.classList.remove("some"); }, 380);
  }

  function updateChallengeCount() {
    let count = 0;
    for (let bit = 0; bit < 7; bit += 1) count += (solvedBits >> bit) & 1;
    document.querySelector("#challenge-count").textContent = count + " / 7";
    attachReviews();
    if (window.mostrarCurador) window.mostrarCurador(count, playerName.textContent);
  }

  function markSpotifySolved() {
    const challenge = document.querySelector("#spotify-challenge");
    challenge.setAttribute("data-complete", "");
    challenge.querySelector(".challenge-status").textContent = "Concluído";
    hideRow(document.querySelector("#answer-row"));
    document.querySelector("#spotify-note").hidden = false;
    updateChallengeCount();
    if (!(solvedBits & 2)) unlockRecording();
  }

  function unlockRecording() {
    const challenge = document.querySelector("#gravacao-challenge");
    challenge.classList.remove("locked");
    challenge.children[1].textContent = "A Última Gravação";
    challenge.querySelector(".challenge-status").textContent = "Pendente";
    document.querySelector("#gravacao-row").hidden = false;
  }

  function markRecordingSolved() {
    const challenge = document.querySelector("#gravacao-challenge");
    challenge.classList.remove("locked");
    challenge.children[1].textContent = "A Última Gravação";
    challenge.setAttribute("data-complete", "");
    challenge.querySelector(".challenge-status").textContent = "Concluído";
    hideRow(document.querySelector("#gravacao-row"));
    document.querySelector("#gravacao-note").hidden = false;
    updateChallengeCount();
    if (!(solvedBits & 4)) unlockOriginal();
  }

  function unlockOriginal() {
    const challenge = document.querySelector("#arquivo-3");
    challenge.classList.remove("locked");
    challenge.children[1].textContent = "Os Apagados";
    challenge.querySelector(".challenge-status").textContent = "Pendente";
    document.querySelector("#original-row").hidden = false;
  }

  function markOriginalSolved() {
    const challenge = document.querySelector("#arquivo-3");
    challenge.classList.remove("locked");
    challenge.children[1].textContent = "Os Apagados";
    challenge.setAttribute("data-complete", "");
    challenge.querySelector(".challenge-status").textContent = "Concluído";
    hideRow(document.querySelector("#original-row"));
    document.querySelector("#original-note").hidden = false;
    updateChallengeCount();
    if (!(solvedBits & 8)) unlockBlindSpot();
  }

  function unlockBlindSpot() {
    const challenge = document.querySelector("#arquivo-4");
    challenge.classList.remove("locked");
    challenge.children[1].textContent = "O Ponto Cego";
    challenge.querySelector(".challenge-status").textContent = "Pendente";
    document.querySelector("#cego-row").hidden = false;
  }

  function markBlindSpotSolved() {
    const challenge = document.querySelector("#arquivo-4");
    challenge.classList.remove("locked");
    challenge.children[1].textContent = "O Ponto Cego";
    challenge.setAttribute("data-complete", "");
    challenge.querySelector(".challenge-status").textContent = "Conclu"+"\u00eddo";
    hideRow(document.querySelector("#cego-row"));
    document.querySelector("#cego-note").hidden = false;
    if (window.fecharOlho) window.fecharOlho(false);
    updateChallengeCount();
    if (!(solvedBits & 16)) unlockInformant();
  }

  function unlockInformant() {
    const challenge = document.querySelector("#arquivo-5");
    challenge.classList.remove("locked");
    challenge.children[1].textContent = "O Informante";
    challenge.querySelector(".challenge-status").textContent = "Pendente";
    document.querySelector("#informante-row").hidden = false;
    refreshPhotoPenalty();
    loadFragment();
  }

  // A foto escura vem cortada em 3 faixas e cada jogador recebe a sua. Quem fica sozinho recebe as outras depois de um tempo.
  let fragmentTimer = 0;
  async function loadFragment() {
    const legend = document.querySelector("#fragmento-legenda");
    const image = document.querySelector("#fragmento-img");
    const extras = document.querySelector("#fragmento-extras");
    const baixar = document.querySelector("#fragmento-baixar");
    if (!legend) return;
    window.clearTimeout(fragmentTimer);
    try {
      const piece = await fetchFragment(name);
      if (!piece) {
        legend.textContent = "O seu pedaço da foto só aparece para quem concluiu os quatro primeiros arquivos.";
        return;
      }
      image.src = piece.caminho;
      image.alt = "Pedaço " + piece.numero + " de " + piece.total + " de uma foto muito escura de uma mulher de perfil, quase toda na sombra.";
      image.hidden = false;
      baixar.href = piece.caminho;
      baixar.download = "pedaco-" + piece.numero + "-de-" + piece.total + ".png";
      baixar.hidden = false;
      legend.hidden = true;
      if (piece.extras && piece.extras.length) {
        extras.replaceChildren(...piece.extras.flatMap((outro) => {
          const rotulo = document.createElement("p");
          rotulo.className = "meta";
          rotulo.textContent = "Pedaço " + outro.numero + " de " + piece.total;
          const imagem = document.createElement("img");
          imagem.className = "escuro";
          imagem.src = outro.caminho;
          imagem.width = 398;
          imagem.alt = "Pedaço " + outro.numero + " de " + piece.total + " da mesma foto.";
          const link = document.createElement("a");
          link.className = "baixar";
          link.href = outro.caminho;
          link.download = "pedaco-" + outro.numero + "-de-" + piece.total + ".png";
          link.textContent = "Baixar";
          const linha = document.createElement("p");
          linha.append(link);
          return [rotulo, imagem, linha];
        }));
      } else if (piece.extras_em > 0) {
        fragmentTimer = window.setTimeout(loadFragment, Math.min(piece.extras_em + 1, 3600) * 1000);
      }
    } catch {
      legend.textContent = "Não foi possível abrir o seu pedaço da foto agora. Recarregue a página.";
    }
  }

  function markInformantSolved() {
    const challenge = document.querySelector("#arquivo-5");
    challenge.classList.remove("locked");
    challenge.children[1].textContent = "O Informante";
    challenge.setAttribute("data-complete", "");
    challenge.querySelector(".challenge-status").textContent = "Concluído";
    hideRow(document.querySelector("#informante-row"));
    document.querySelector("#informante-note").hidden = false;
    updateChallengeCount();
    if (!(solvedBits & 32)) unlockTrap();
  }

  function unlockTrap() {
    const challenge = document.querySelector("#arquivo-6");
    challenge.classList.remove("locked");
    challenge.children[1].textContent = "A Armadilha";
    challenge.querySelector(".challenge-status").textContent = "Pendente";
    document.querySelector("#armadilha-row").hidden = false;
    loadRegistro();
  }

  // O registro de acesso é montado no servidor com as horas do próprio jogador. As três linhas com segundos são as verdadeiras.
  async function loadRegistro() {
    const target = document.querySelector("#registro-acesso");
    if (target) await renderRegistro(target);
  }

  async function renderRegistro(target) {
    try {
      const registro = await fetchRegistro(name);
      if (!registro) {
        target.textContent = "O registro só se abre para quem concluiu o quinto arquivo.";
        return;
      }
      const hash = await sha256Hex("sessao:" + registro.jogador);
      const sessao = (hash.slice(0, 4) + "-" + hash.slice(4, 8)).toUpperCase();
      const ano = new Date().getFullYear();
      const make = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
      };
      const topo = make("div", "reg-topo");
      topo.append(make("strong", "", "REGISTRO DE ACESSO"), make("span", "", "CONFIDENCIAL \u00b7 SALA DO CURADOR"));
      const meta = make("dl", "reg-meta");
      [["terminal", "OLHO-07"], ["sess\u00e3o", sessao], ["jogador", registro.jogador], ["origem", "navegador externo"], ["fuso", "UTC-03:00"], ["leitura", "sala do Curador"]]
        .forEach(([chave, valor]) => meta.append(make("dt", "", chave), make("dd", "", valor)));
      const tabela = make("table", "reg-log");
      const cabeca = make("tr");
      ["seq", "data", "hora", "evento", "arquivo", "status"].forEach((titulo) => cabeca.append(make("th", "", titulo)));
      const thead = make("thead");
      thead.append(cabeca);
      tabela.append(thead);
      const corpo = make("tbody");
      registro.linhas.forEach((linha, indice) => {
        const [dia, hora] = linha.quando.split(" ");
        const tr = make("tr");
        tr.append(
          make("td", "reg-seq", "#" + String(indice + 1).padStart(4, "0")),
          make("td", "", dia + "/" + ano),
          make("td", "reg-hora", hora),
          make("td", "", "RESPOSTA ACEITA"),
          make("td", "", String(linha.desafio).padStart(2, "0") + " \u00b7 " + linha.titulo),
          make("td", "reg-ok", "ACEITO"),
        );
        corpo.append(tr);
      });
      tabela.append(corpo);
      const rolagem = make("div", "reg-rolagem");
      rolagem.append(tabela);
      const rodape = make("div", "reg-rodape", registro.linhas.length + " eventos registrados \u00b7 fim do registro");
      target.replaceChildren(topo, meta, rolagem, rodape);
    } catch {
      target.textContent = "Não foi possível abrir o registro agora. Recarregue a página.";
    }
  }

  function markTrapSolved() {
    const challenge = document.querySelector("#arquivo-6");
    challenge.classList.remove("locked");
    challenge.children[1].textContent = "A Armadilha";
    challenge.setAttribute("data-complete", "");
    challenge.querySelector(".challenge-status").textContent = "Conclu\u00eddo";
    hideRow(document.querySelector("#armadilha-row"));
    document.querySelector("#armadilha-note").hidden = false;
    updateChallengeCount();
    if (!(solvedBits & 64)) unlockFinal();
  }

  function unlockFinal() {
    const challenge = document.querySelector("#arquivo-7");
    challenge.classList.remove("locked");
    challenge.children[1].textContent = "O Olho";
    challenge.querySelector(".challenge-status").textContent = "Pendente";
    document.querySelector("#final-row").hidden = false;
    if (window.montarFinal) window.montarFinal(name, document.querySelector("#final-area"), concluirFinal);
  }

  // Chamado quando a terceira etapa do arquivo 7 é vencida (código e texto vêm do servidor) ou quando o livro já estava concluído.
  async function concluirFinal(code, revelacao) {
    if (code) finalAnswer = code;
    const jaSalvo = Boolean(solvedBits & 64);
    solvedBits |= 64;
    markFinalSolved();
    if (revelacao) document.querySelector("#final-revelacao").textContent = revelacao;
    if (!code || jaSalvo) return;
    pageStatus.textContent = "Protocolo Zero interrompido. A última carta foi liberada.";
    try {
      await pushProgress(account || (await connect(), account), solvedBits, proofs());
      await refreshScores();
    } catch {
      pageStatus.textContent = "Concluído, mas não foi possível salvar no placar. Recarregue a página para tentar de novo.";
    }
  }

  function markFinalSolved() {
    const challenge = document.querySelector("#arquivo-7");
    challenge.classList.remove("locked");
    challenge.children[1].textContent = "O Olho";
    challenge.setAttribute("data-complete", "");
    challenge.querySelector(".challenge-status").textContent = "Conclu\u00eddo";
    hideRow(document.querySelector("#final-row"));
    document.querySelector("#final-note").hidden = false;
    if (window.mostrarRevelacaoFinal) window.mostrarRevelacaoFinal(name, document.querySelector("#final-revelacao"));
    updateChallengeCount();
  }

  // (Desafio 7 tem tela pr\u00f3pria.) Restos gen\u00e9ricos: não têm tela própria: só aparecem como concluídos.
  function markGenericSolved(number) {
    const challenge = document.querySelector("#arquivo-" + number);
    if (!challenge) return;
    challenge.classList.remove("locked");
    challenge.setAttribute("data-complete", "");
    challenge.querySelector(".challenge-status").textContent = "Conclu\u00eddo";
  }

  function applyServerProgress(bits) {
    if (bits & 1) {
      solvedBits |= 1;
      markSpotifySolved();
    }
    if (bits & 2) {
      solvedBits |= 2;
      markRecordingSolved();
    }
    if (bits & 4) {
      solvedBits |= 4;
      markOriginalSolved();
    }
    if (bits & 8) {
      solvedBits |= 8;
      markBlindSpotSolved();
    }
    if (bits & 16) {
      solvedBits |= 16;
      markInformantSolved();
    }
    if (bits & 32) {
      solvedBits |= 32;
      markTrapSolved();
    }
    if (bits & 64) {
      solvedBits |= 64;
      markFinalSolved();
    }
    for (let number = 8; number <= 7; number += 1) {
      if (bits & (1 << (number - 1))) {
        solvedBits |= 1 << (number - 1);
        markGenericSolved(number);
      }
    }
    updateChallengeCount();
  }

  // A resposta do ponto cego é comparada em minúsculas, sem acento e sem espaços.
  function normalizeWord(text) {
    return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
  }

  // Quem confere é o servidor. Aqui só se pergunta se uma resposta guardada neste aparelho ainda vale.
  async function confirmed(challenge, answer) {
    if (!answer) return false;
    try {
      const result = await tryAnswer(name, challenge, answer);
      return Boolean(result.certa);
    } catch {
      return false;
    }
  }

  async function restoreSpotify() {
    const saved = readSetting(storageKeys.spotify);
    if (saved && await confirmed(1, saved)) {
      solvedAnswer = saved;
      solvedBits |= 1;
      markSpotifySolved();
    }
  }

  async function restoreRecording() {
    const saved = readSetting(storageKeys.recording);
    if (saved && await confirmed(2, saved)) {
      recordingAnswer = saved;
      solvedBits |= 2;
      markRecordingSolved();
    }
  }

  async function restoreOriginal() {
    const saved = readSetting(storageKeys.original);
    if (saved && (solvedBits & 2) && await confirmed(3, saved)) {
      originalAnswer = saved;
      solvedBits |= 4;
      markOriginalSolved();
    }
  }

  async function restoreBlindSpot() {
    const saved = readSetting(storageKeys.blindSpot);
    if (saved && (solvedBits & 4) && await confirmed(4, saved)) {
      blindAnswer = saved;
      solvedBits |= 8;
      markBlindSpotSolved();
    }
  }

  async function restoreInformant() {
    const saved = readSetting(storageKeys.informant);
    if (saved && (solvedBits & 8) && await confirmed(5, saved)) {
      informantAnswer = saved;
      solvedBits |= 16;
      markInformantSolved();
    }
  }

  async function restoreTrap() {
    const saved = readSetting(storageKeys.trap);
    if (saved && (solvedBits & 16) && await confirmed(6, saved)) {
      trapAnswer = saved;
      solvedBits |= 32;
      markTrapSolved();
    }
  }

  // Confere o cadastro no banco, recupera o progresso e envia o que só existe neste aparelho.
  async function connect() {
    const row = await findPlayer(name);
    if (!row) {
      leaveGame();
      location.replace("/");
      return false;
    }
    account = { id: row.id, name: row.nickname };
    playerName.textContent = row.nickname;
    const unsaved = (solvedBits | row.solved) !== row.solved;
    applyServerProgress(row.solved);
    if (unsaved) await pushProgress(account, solvedBits, proofs());
    return true;
  }

  async function saveNewProgress(confirmation) {
    try {
      if (!account && !await connect()) return;
      await pushProgress(account, solvedBits, proofs());
      await refreshScores();
      pageStatus.textContent = "Carta liberada. Leia na aba cartas.";
      // O próximo enigma já aparece, mas só aceita respostas 15 min depois: pergunta ao banco quanto falta.
      Object.values(waits).forEach((wait) => wait.sync());
    } catch {
      pageStatus.textContent = confirmation + " Não foi possível salvar no placar. Tente de novo.";
    }
  }

  // O jogador-isca tem um nome que \u00e9 anagrama de PLINIO (e n\u00e3o \u00e9 o pr\u00f3prio PLINIO).
  function isDecoy(nickname) {
    const letters = nickname.toLowerCase().split("").sort().join("");
    return letters === "iilnop" && nickname.toLowerCase() !== "plinio";
  }

  function decoyLabel(nickname) {
    if (!decoyClicks) return nickname;
    const letters = nickname.split("");
    for (let i = letters.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    return letters.join("");
  }

  async function decoyClick(nickname) {
    // O clique de sete vezes agora é só o epílogo de quem já concluiu o arquivo 7.
    if (!(solvedBits & 64) || decoyRevealed) return;
    decoyClicks += 1;
    if (decoyClicks < 7) {
      refreshScores();
      return;
    }
    decoyClicks = 0;
    try {
      const epilogo = await fetchReveal(name);
      if (!epilogo) return;
      decoyRevealed = true;
      pageStatus.textContent = epilogo;
      await refreshScores();
    } catch {
      pageStatus.textContent = "Não foi possível abrir o epílogo. Tente de novo.";
    }
  }

  function renderScores(scores) {
    // Quem concluiu os 7 desafios primeiro ganha uma coroa ao lado do nome.
    const concluidos = scores.filter((score) => score.solved === 127 && score.concluiu_em);
    const vencedor = concluidos.length
      ? concluidos.reduce((a, b) => (Date.parse(b.concluiu_em) < Date.parse(a.concluiu_em) ? b : a)).nickname
      : null;
    const rows = scores.map(({ nickname, solved, ultimo_visto }) => {
      const row = document.createElement("tr");
      const label = document.createElement("td");
      const online = Boolean(ultimo_visto) && Date.now() - Date.parse(ultimo_visto) < 75000;
      const dot = document.createElement("span");
      dot.className = "bolinha " + (online ? "on" : "off");
      dot.textContent = "●";
      dot.setAttribute("role", "img");
      dot.setAttribute("aria-label", online ? "online" : "offline");
      dot.title = online ? "online" : "offline";
      const nameText = document.createElement("span");
      nameText.textContent = nickname;
      label.append(dot);
      if (nickname === vencedor) {
        const crown = document.createElement("span");
        crown.className = "coroa";
        crown.textContent = "♛";
        crown.setAttribute("role", "img");
        crown.setAttribute("aria-label", "primeiro a concluir os sete desafios");
        crown.title = "Primeiro a concluir os sete desafios";
        label.append(crown);
      }
      label.append(nameText);
      if (isDecoy(nickname)) {
        nameText.textContent = decoyRevealed ? "PLINIO" : decoyLabel(nickname);
        label.addEventListener("click", () => decoyClick(nickname));
      }
      row.append(label);

      let completed = 0;
      for (let challenge = 0; challenge < 7; challenge += 1) {
        const cell = document.createElement("td");
        const complete = Boolean(solved & (1 << challenge));
        cell.textContent = complete ? "✓" : "·";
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
        const query = "?select=nickname,solved,joined_at,ultimo_visto,concluiu_em&order=solved.desc,joined_at.asc,id.asc"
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

  // Penalidade compartilhada do enigma da foto: um erro de qualquer jogador trava o enigma para todos por 24 horas.
  let photoDeadline = 0;
  let photoInfo = null;
  let photoTimer = 0;

  function applyPhotoPenalty(penalty) {
    photoInfo = penalty;
    photoDeadline = penalty ? Date.now() + Number(penalty.restante) * 1000 : 0;
    showPhotoPenalty();
  }

  function showPhotoPenalty() {
    const submit = informantForm.querySelector("button[type=submit]");
    const left = photoDeadline - Date.now();
    const opening = waits.informant ? waits.informant.opening() : 0;
    if (opening > 0 && photoInfo && left > 0) {
      if (!photoTimer) photoTimer = window.setInterval(showPhotoPenalty, 1000);
      return;
    }
    if (!photoInfo || left <= 0) {
      if (opening <= 0) {
        informantInput.disabled = false;
        submit.disabled = false;
      }
      if (photoTimer) {
        window.clearInterval(photoTimer);
        photoTimer = 0;
        informantStatus.textContent = "";
      }
      return;
    }
    informantInput.disabled = true;
    submit.disabled = true;
    const total = Math.ceil(left / 1000);
    const hours = String(Math.floor(total / 3600)).padStart(2, "0");
    const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
    const seconds = String(total % 60).padStart(2, "0");
    informantStatus.textContent = photoInfo.jogador + " digitou " + photoInfo.tentativa
      + ". Está errado, como punição todos devem aguardar " + hours + ":" + minutes + ":" + seconds + ". Um erro custa a todos: combinem antes de digitar.";
    if (!photoTimer) photoTimer = window.setInterval(showPhotoPenalty, 1000);
  }

  async function refreshPhotoAttempts() {
    const box = document.querySelector("#foto-tentativas");
    const body = document.querySelector("#foto-tentativas-corpo");
    const attempts = await fetchPhotoAttempts();
    box.hidden = attempts.length === 0;
    body.replaceChildren(...attempts.map(({ jogador, tentativa, feito_em }) => {
      const row = document.createElement("tr");
      const when = new Date(feito_em).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      for (const text of [jogador, tentativa, when]) {
        const cell = document.createElement("td");
        cell.textContent = text;
        row.append(cell);
      }
      return row;
    }));
  }

  async function refreshPhotoPenalty() {
    if (solvedBits & 16) return;
    try {
      applyPhotoPenalty(await fetchPhotoPenalty());
      await refreshPhotoAttempts();
    } catch { /* sem rede: a próxima atualização tenta de novo */ }
  }

  // A espera vale no banco (para não sumir ao limpar o navegador); o navegador só mostra a contagem.
  // Há dois motivos de espera: resposta errada (10 min, só neste enigma) e a abertura do enigma (ele aparece na hora,
  // mas só aceita respostas 15 min depois do anterior). A contagem mostrada é a maior das duas.
  function challengeRow(challenge) {
    return document.querySelector(challenge === 1 ? "#spotify-challenge" : challenge === 2 ? "#gravacao-challenge" : "#arquivo-" + challenge);
  }

  function clock(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
    const seconds = String(totalSeconds % 60).padStart(2, "0");
    return (hours ? hours + ":" : "") + minutes + ":" + seconds;
  }

  function makeWait(id, challenge, form, input, status, options = {}) {
    const key = "arquivo7-espera-" + id + "-" + String(name).toLowerCase();
    const submit = form.querySelector("button[type=submit]");
    const badge = document.createElement("span");
    badge.className = "abre-em";
    badge.hidden = true;
    submit.after(badge);
    let timer = 0;
    let openingUntil = 0;
    const wait = {
      opening() {
        return Math.max(0, openingUntil - Date.now());
      },
      left() {
        return Math.max(0, (Number(readSetting(key)) || 0) - Date.now());
      },
      set(seconds) {
        saveSetting(key, String(seconds > 0 ? Date.now() + seconds * 1000 : 0));
        wait.update();
      },
      setOpening(seconds) {
        openingUntil = seconds > 0 ? Date.now() + seconds * 1000 : 0;
        wait.update();
      },
      // Pergunta ao banco quanto falta (sem rede, vale o que o navegador lembra).
      async sync() {
        try { wait.set(await fetchWait(name, challenge)); } catch { wait.update(); }
        if (challenge > 1) {
          try { wait.setOpening(await fetchOpening(name, challenge)); } catch { wait.update(); }
        }
      },
      update() {
        const wrong = wait.left();
        const opening = wait.opening();
        const left = Math.max(wrong, opening);
        const row = challengeRow(challenge);
        const rowStatus = row && row.querySelector(".challenge-status");
        if (opening > 0) {
          badge.hidden = false;
          badge.textContent = "responder em " + clock(Math.ceil(opening / 1000));
          if (rowStatus && !row.hasAttribute("data-complete")) rowStatus.textContent = "abre em " + clock(Math.ceil(opening / 1000));
        } else {
          badge.hidden = true;
          if (rowStatus && !row.hasAttribute("data-complete") && /^abre em/.test(rowStatus.textContent)) rowStatus.textContent = "Pendente";
        }
        if (left <= 0) {
          if (!(options.extraBlock && options.extraBlock())) {
            input.disabled = false;
            submit.disabled = false;
          }
          if (timer) {
            window.clearInterval(timer);
            timer = 0;
            if (!(options.extraBlock && options.extraBlock())) status.textContent = "";
          }
          return;
        }
        input.disabled = true;
        submit.disabled = true;
        const total = Math.ceil(left / 1000);
        status.textContent = opening >= wrong
          ? "Você já pode ler o enigma, mas só responder em " + clock(total) + "."
          : "Resposta incorreta. Nova tentativa em " + clock(total) + ".";
        if (!timer) timer = window.setInterval(wait.update, 1000);
      },
      // true se ainda está em espera (a tentativa nem é conferida).
      async blocked() {
        await wait.sync();
        return wait.left() > 0 || wait.opening() > 0;
      },
      // Manda a tentativa ao servidor. true se está certa; se errada, mostra a espera que o servidor impôs.
      async attempt(answer) {
        wait.wrong = false;
        try {
          const result = await tryAnswer(name, challenge, answer);
          if (result.certa) return true;
          input.value = "";
          if (Number(result.aguarde) > 0) {
            wait.setOpening(Number(result.aguarde));
          } else if (Number(result.espera) > 0) {
            wait.wrong = true;
            wait.set(Number(result.espera));
          } else if (result.livre) {
            status.textContent = "Resposta incorreta. Pode tentar de novo.";
          } else status.textContent = "Não foi possível conferir agora. Tente de novo.";
        } catch {
          status.textContent = "Não foi possível conferir agora. Tente de novo.";
        }
        return false;
      },
    };
    return wait;
  }

  const waits = {
    spotify: makeWait("spotify", 1, binaryForm, binaryAnswer, binaryStatus),
    recording: makeWait("gravacao", 2, recordingForm, recordingInput, recordingStatus),
    original: makeWait("original", 3, originalForm, originalInput, originalStatus),
    blind: makeWait("ponto-cego", 4, blindForm, blindInput, blindStatus),
    informant: makeWait("informante", 5, informantForm, informantInput, informantStatus, { extraBlock: () => photoDeadline > Date.now() }),
    trap: makeWait("armadilha", 6, trapForm, trapInput, trapStatus),
  };

  binaryForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (await waits.spotify.blocked()) return;
    const typed = binaryAnswer.value.trim();
    const answer = typed.endsWith("/") ? typed : typed + "/";
    if (!await waits.spotify.attempt(answer)) return;

    solvedAnswer = answer;
    solvedBits |= 1;
    saveSetting(storageKeys.spotify, solvedAnswer);
    markSpotifySolved();
    await saveNewProgress("Resposta correta.");
  });

  recordingForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (await waits.recording.blocked()) return;
    const answer = recordingInput.value.replace(/\D/g, "");
    if (!await waits.recording.attempt(answer)) return;

    recordingAnswer = answer;
    solvedBits |= 2;
    saveSetting(storageKeys.recording, recordingAnswer);
    markRecordingSolved();
    await saveNewProgress("Registro confirmado.");
  });

  originalForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (await waits.original.blocked()) return;
    // Data e responsável vão juntos ("data:nome"); o artigo antes do nome não conta.
    const signer = normalizeWord(originalSigner.value.replace(/^\s*(o|a|os|as)\s+/i, ""));
    const answer = originalInput.value.replace(/\D/g, "") + ":" + signer;
    if (!await waits.original.attempt(answer)) return;

    originalAnswer = answer;
    solvedBits |= 4;
    saveSetting(storageKeys.original, originalAnswer);
    markOriginalSolved();
    await saveNewProgress("Data confirmada.");
  });

  blindToggle.addEventListener("click", () => {
    if (!window.fecharOlho) return;
    const shut = blindToggle.getAttribute("aria-pressed") !== "true";
    window.fecharOlho(shut);
    blindToggle.setAttribute("aria-pressed", String(shut));
    blindToggle.textContent = shut ? "abrir o olho" : "fechar o olho";
  });

  blindForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (await waits.blind.blocked()) return;
    const answer = normalizeWord(blindInput.value);
    if (!await waits.blind.attempt(answer)) return;

    blindAnswer = answer;
    solvedBits |= 8;
    saveSetting(storageKeys.blindSpot, blindAnswer);
    markBlindSpotSolved();
    await saveNewProgress("Palavra confirmada.");
  });

  informantForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (photoDeadline > Date.now()) {
      showPhotoPenalty();
      return;
    }
    if (await waits.informant.blocked()) return;
    const typed = informantInput.value.trim();
    let result;
    try {
      result = await tryAnswer(name, 5, typed);
    } catch {
      informantStatus.textContent = "Não foi possível conferir agora. Tente de novo.";
      return;
    }
    if (!result.certa) {
      if (Number(result.aguarde) > 0) {
        waits.informant.setOpening(Number(result.aguarde));
      } else if (result.penalidade) {
        applyPhotoPenalty(result.penalidade);
        refreshPhotoAttempts().catch(() => {});
      } else if (result.livre) {
        informantStatus.textContent = "Resposta incorreta. Pode tentar de novo.";
      } else {
        informantStatus.textContent = "Não foi possível conferir agora. Tente de novo.";
      }
      return;
    }

    informantAnswer = typed.replace(/\D/g, "");
    solvedBits |= 16;
    saveSetting(storageKeys.informant, informantAnswer);
    markInformantSolved();
    await saveNewProgress("Código confirmado.");
  });

  // Dicas por tempo: cada jogador recebe a dica 1 depois de 1 h, a 2 depois de 2 h 30 e a 3 depois de 4 h,
  // contadas a partir da abertura do enigma. Quem decide é o banco; aqui só se mostra a contagem.
  const hintSlots = [
    [1, binaryStatus], [2, recordingStatus], [3, originalStatus],
    [4, blindStatus], [5, informantStatus], [6, trapStatus],
  ];
  const hintOpen = new Set();
  const hintBoxes = new Map();

  function hintBox(challenge, status) {
    if (hintBoxes.has(challenge)) return hintBoxes.get(challenge);
    const box = document.createElement("div");
    box.className = "dicas";
    box.hidden = true;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "dicas-botao";
    const meter = document.createElement("span");
    meter.className = "dicas-medidor";
    const list = document.createElement("ol");
    list.className = "dicas-lista";
    list.hidden = true;
    button.addEventListener("click", () => {
      if (button.disabled) return;
      if (hintOpen.has(challenge)) hintOpen.delete(challenge); else hintOpen.add(challenge);
      list.hidden = !hintOpen.has(challenge);
      button.setAttribute("aria-expanded", String(!list.hidden));
    });
    box.append(button, meter, list);
    status.closest("form").append(box);
    const parts = { box, button, meter, list };
    hintBoxes.set(challenge, parts);
    return parts;
  }

  function renderHints(data) {
    const byChallenge = new Map(data.map((item) => [Number(item.desafio), item]));
    for (const [challenge, status] of hintSlots) {
      const item = byChallenge.get(challenge);
      const parts = hintBox(challenge, status);
      if (!item || !(item.niveis || []).length) {
        parts.box.hidden = true;
        continue;
      }
      const levels = item.niveis || [];
      const open = levels.filter((level) => level.liberada);
      const next = levels.find((level) => !level.liberada);
      parts.box.hidden = false;
      parts.button.textContent = "Dica " + open.length + "/" + levels.length;
      parts.button.disabled = open.length === 0;
      parts.next = next ? Date.now() + Number(next.restante) * 1000 : 0;
      parts.meter.textContent = next ? "próxima dica em " + clock(Math.ceil(Number(next.restante))) : "todas liberadas";
      parts.list.replaceChildren(...open.map((level) => {
        const row = document.createElement("li");
        // **palavra** vira destaque.
        String(level.texto).split("**").forEach((piece, index) => {
          if (index % 2) {
            const strong = document.createElement("strong");
            strong.textContent = piece;
            row.append(strong);
          } else row.append(piece);
        });
        return row;
      }));
      if (open.length === 0) hintOpen.delete(challenge);
      parts.list.hidden = !hintOpen.has(challenge);
      parts.button.setAttribute("aria-expanded", String(!parts.list.hidden));
    }
  }

  // Contador público de erros, por enigma e por jogador.
  async function refreshErrors() {
    const body = document.querySelector("#erros-rows");
    const foot = document.querySelector("#erros-totais");
    const status = document.querySelector("#erros-status");
    if (!body || !foot) return;
    try {
      const data = await fetchErrors();
      const cell = (text, tag = "td") => {
        const element = document.createElement(tag);
        element.textContent = text;
        return element;
      };
      const count = (value) => (Number(value) > 0 ? String(value) : "·");
      body.replaceChildren(...(data.jogadores || []).map((player) => {
        const row = document.createElement("tr");
        row.append(cell(player.nickname));
        for (let challenge = 1; challenge <= 6; challenge += 1) row.append(cell(count(player["e" + challenge])));
        row.append(cell(String(player.total)));
        return row;
      }));
      const totals = data.totais || [];
      foot.replaceChildren(
        cell("Todos", "th"),
        ...[0, 1, 2, 3, 4, 5].map((index) => cell(String(totals[index] || 0))),
        cell(String(totals.reduce((sum, value) => sum + Number(value || 0), 0))),
      );
      status.textContent = (data.jogadores || []).length ? "" : "Ninguém errou ainda.";
    } catch {
      status.textContent = "Contador de erros indisponível no momento. Tentando novamente.";
    }
  }

  // A próxima dica abre por tempo: o relógio anda no navegador entre uma consulta e outra ao banco.
  window.setInterval(() => {
    for (const parts of hintBoxes.values()) {
      if (!parts.next || parts.box.hidden) continue;
      const left = Math.ceil((parts.next - Date.now()) / 1000);
      if (left <= 0) { parts.next = 0; refreshHints(); continue; }
      parts.meter.textContent = "próxima dica em " + clock(left);
    }
  }, 1000);

  async function refreshHints() {
    if (!name || document.hidden) return;
    try {
      renderHints(await fetchHints(name));
    } catch { /* sem rede: a próxima atualização tenta de novo */ }
  }
  for (const [, status] of hintSlots) {
    status.closest("form").addEventListener("submit", () => window.setTimeout(refreshHints, 1500));
  }

  // Pista dupla: o código de seis dígitos e a palavra escondida no espectrograma de uma faixa do player.
  // As duas vão juntas ao servidor ("código:palavra") e só passam se as duas estiverem certas.
  trapForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (await waits.trap.blocked()) return;
    const answer = trapInput.value.replace(/\D/g, "") + ":" + normalizeWord(trapWord.value);
    if (!await waits.trap.attempt(answer)) return;

    trapAnswer = answer;
    solvedBits |= 32;
    saveSetting(storageKeys.trap, trapAnswer);
    markTrapSolved();
    await saveNewProgress("C\u00f3digo confirmado.");
  });

  // O olho guarda a cópia que o Curador não quis que circulasse, mas só abre para quem insiste:
  // sete toques seguidos, sem parar mais de um segundo e meio entre eles. Cada toque só faz o olho estremecer.
  const eye = document.querySelector(".eye");
  if (eye) {
    let toques = 0;
    let ultimoToque = 0;
    eye.addEventListener("click", () => {
      const agora = Date.now();
      toques = agora - ultimoToque > 1500 ? 1 : toques + 1;
      ultimoToque = agora;
      eye.classList.remove("eye-mexe");
      void eye.offsetWidth;
      eye.classList.add("eye-mexe");
      if (toques >= 7) {
        toques = 0;
        location.href = atob("==wLjtWblFWYzJWLvRncv12L".split("").reverse().join(""));
      }
    });
  }

  async function start() {
    Object.values(waits).forEach((wait) => { wait.update(); wait.sync(); });
    refreshPhotoPenalty();
    await restoreSpotify();
    await restoreRecording();
    await restoreOriginal();
    await restoreBlindSpot();
    await restoreInformant();
    await restoreTrap();
    try {
      await connect();
    } catch {
      pageStatus.textContent = "Não foi possível conferir seu progresso. Recarregue a página para tentar de novo.";
    }
    await refreshScores();
    refreshHints();
    refreshErrors();
    window.setInterval(refreshHints, 20000);
    window.setInterval(refreshErrors, 15000);
    window.setInterval(refreshScores, 15000);
    window.setInterval(refreshPhotoPenalty, 15000);
  }

  const dossier = document.querySelector(".dossie-atual");
  const dossierContents = document.querySelector("#dossie-conteudo");
  const files = [...document.querySelectorAll(".files > tbody > .answer-row")].map((answer) => {
    const heading = answer.previousElementSibling;
    const anchor = document.createComment("Posição original do formulário");
    answer.before(anchor);
    return { answer, heading, anchor };
  });
  let openFile;

  function updateDossier() {
    const next = files.find(({ heading, answer }) => !heading.hasAttribute("data-complete") && !answer.hidden);
    if (next === openFile) return;
    if (openFile) {
      openFile.anchor.after(openFile.answer);
      openFile.heading.hidden = false;
    }
    openFile = next;
    dossier.hidden = !next;
    if (!next) return;
    document.querySelector("#dossie-numero").textContent = "[" + next.heading.cells[0].textContent + "]";
    document.querySelector("#dossie-titulo").textContent = next.heading.cells[1].textContent;
    next.heading.hidden = true;
    dossierContents.append(next.answer);
  }

  const progressObserver = new MutationObserver(updateDossier);
  for (const { heading, answer } of files) {
    progressObserver.observe(heading, { attributeFilter: ["data-complete"] });
    progressObserver.observe(answer, { attributeFilter: ["hidden"] });
  }
  updateDossier();
  start();
})();
