"use strict";

(function loginScreen() {
  const form = document.querySelector("#player-form");
  const player = document.querySelector("#player");
  const status = document.querySelector("#register-status");
  const button = document.querySelector("#register-player");
  const returning = document.querySelector("#player-return");
  const sessionBox = document.querySelector("#session-box");

  // Quem já entrou neste aparelho vê um atalho para os arquivos no lugar do formulário.
  const current = readSetting(storageKeys.session);
  if (current) {
    document.querySelector("#session-name").textContent = current;
    sessionBox.hidden = false;
    form.hidden = true;
    returning.hidden = true;
    document.querySelector("#session-logout").addEventListener("click", () => {
      leaveGame();
      location.reload();
    });
  }

  player.value = readSetting(storageKeys.player) || "";
  player.addEventListener("change", () => saveSetting(storageKeys.player, cleanName(player.value)));

  // Entra com o nome informado: se ele já existe, volta ao mesmo cadastro; se não, cria o jogador.
  async function enter(rawName) {
    const name = cleanName(rawName);
    let row = await findPlayer(name);
    if (row) return { name: row.nickname, returning: true };

    if (await createPlayer(crypto.randomUUID(), name)) return { name, returning: false };
    row = await findPlayer(name);
    if (!row) throw new Error("Não foi possível entrar.");
    return { name: row.nickname, returning: true };
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!cleanName(player.value) || button.disabled) return;
    button.disabled = true;
    status.textContent = "Procurando seu nome...";
    try {
      const result = await enter(player.value);
      player.value = result.name;
      saveSetting(storageKeys.player, result.name);
      saveSetting(storageKeys.session, result.name);
      status.textContent = result.returning
        ? "Bem-vindo de volta, " + result.name + "."
        : "Nome registrado. Boa sorte, " + result.name + ".";
      await new Promise((resolve) => setTimeout(resolve, 900));
      location.href = "/desafios/";
    } catch {
      status.textContent = "Não foi possível entrar. Tente novamente.";
      button.disabled = false;
    }
  });

  // Na primeira visita, o cumprimento é digitado letra a letra.
  async function typeGreeting() {
    if (readSetting(storageKeys.welcome)) return;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const greeting = document.querySelector("#greeting");
      const message = greeting.textContent;
      greeting.setAttribute("aria-label", message);
      greeting.textContent = "";
      for (const character of message) {
        greeting.textContent += character;
        await new Promise((resolve) => setTimeout(resolve, 36));
      }
    }
    saveSetting(storageKeys.welcome, "sim");
  }

  typeGreeting();
})();
