"use strict";

(function lettersScreen() {
  const name = readSetting(storageKeys.session);
  if (!name) {
    location.replace("/");
    return;
  }

  const allSolved = 127;
  const pageStatus = document.querySelector("#status");
  const sequence = document.querySelector("#sequencia");
  const list = document.querySelector("#cartas-lista");
  const finalLocked = document.querySelector("#final-locked");
  const finalForm = document.querySelector("#final-form");
  const finalCode = document.querySelector("#final-code");
  const finalStatus = document.querySelector("#final-status");
  const finalLetter = document.querySelector("#final-letter");
  const letters = {};
  let solvedBits = 0;
  let finalOpened = false;

  document.querySelector("#player-name").textContent = name;
  document.querySelector("#logout").addEventListener("click", () => {
    leaveGame();
    if (window.irPara) window.irPara("/"); else location.href = "/";
  });

  function paragraphs(text) {
    return text.split(/\n\s*\n/).map((paragraph) => {
      const line = document.createElement("p");
      line.textContent = paragraph;
      // Assinatura ("— V.") e instrução do prêmio ganham estilo próprio na folha.
      if (/^[—-]\s*V\.?$/.test(paragraph.trim())) line.className = "assinatura";
      if (/^Mas um de vocês chegou primeiro/.test(paragraph.trim())) line.className = "premio";
      return line;
    });
  }

  // Cada enigma resolvido libera uma carta e uma sequ\u00eancia de n\u00fameros.
  function renderLetter(number, open) {
    if (document.querySelector("#carta-" + number)) return;
    const letter = letters[number];
    const box = document.createElement("div");
    box.id = "carta-" + number;
    box.className = "carta";
    box.dataset.numero = String(number);
    const details = document.createElement("details");
    details.open = open;
    const summary = document.createElement("summary");
    const code = document.createElement("strong");
    code.className = "codigo";
    code.textContent = letter.codigo;
    summary.append("carta " + number + " \u00b7 ", code);
    details.append(summary, ...paragraphs(letter.texto));
    box.append(details);
    const next = [...list.children].find((item) => Number(item.dataset.numero) > number);
    list.insertBefore(box, next || null);
    document.querySelector("#cartas-vazio").hidden = true;
  }

  function updateSequence() {
    const slots = [];
    for (let number = 1; number <= 7; number += 1) slots.push(letters[number] ? letters[number].codigo : "\u00b7\u00b7\u00b7\u00b7");
    sequence.hidden = Object.keys(letters).length === 0;
    sequence.textContent = "Sequ\u00eancia: " + slots.join(" ");
  }

  function updateFinal() {
    const ready = (solvedBits & allSolved) === allSolved;
    finalForm.hidden = !ready || finalOpened;
    finalLocked.hidden = finalOpened;
    if (ready && !finalOpened) finalLocked.textContent = "Destrancada. Junte as sete sequ\u00eancias, na ordem.";
  }

  function showFinalLetter(text) {
    finalOpened = true;
    finalLetter.replaceChildren(...paragraphs(text));
    finalLetter.hidden = false;
    updateFinal();
  }

  async function start() {
    let row;
    try {
      row = await findPlayer(name);
    } catch {
      pageStatus.textContent = "N\u00e3o foi poss\u00edvel conferir seu progresso. Recarregue a p\u00e1gina.";
      return;
    }
    if (!row) {
      leaveGame();
      location.replace("/");
      return;
    }
    solvedBits = row.solved;

    let newest = 0;
    let failed = false;
    for (let number = 1; number <= 7; number += 1) {
      if (!(solvedBits & (1 << (number - 1)))) continue;
      try {
        const letter = await fetchLetter(name, number);
        if (letter) {
          letters[number] = letter;
          newest = number;
        }
      } catch {
        failed = true;
      }
    }
    // A carta mais recente j\u00e1 chega aberta; as outras ficam fechadas.
    for (const number of Object.keys(letters)) renderLetter(Number(number), Number(number) === newest);
    if (failed) pageStatus.textContent = "N\u00e3o foi poss\u00edvel buscar algumas cartas. Recarregue a p\u00e1gina.";
    updateSequence();
    updateFinal();

    const saved = readSetting(storageKeys.finalLetter);
    if (saved && (solvedBits & allSolved) === allSolved) {
      try {
        const text = await fetchFinalLetter(saved, name);
        if (text) showFinalLetter(text);
      } catch { /* A carta final pode ser aberta de novo pelo formul\u00e1rio. */ }
    }
  }

  finalForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const text = await fetchFinalLetter(finalCode.value, name);
      if (!text) {
        finalStatus.textContent = "Essa jun\u00e7\u00e3o n\u00e3o abre a carta. Confira os n\u00fameros e a ordem.";
        finalCode.focus();
        return;
      }
      saveSetting(storageKeys.finalLetter, finalCode.value.replace(/\D/g, ""));
      finalStatus.textContent = "";
      showFinalLetter(text);
    } catch {
      finalStatus.textContent = "N\u00e3o foi poss\u00edvel abrir a carta agora. Tente de novo.";
    }
  });

  start();
})();
