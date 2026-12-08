"use strict";

(function drawEye() {
  const eye = document.querySelector(".eye");
  if (!eye) return;

  const baseLines = eye.textContent.split("\n");
  const filled = baseLines.map((line, index) => (line.trim() ? index : -1)).filter((index) => index >= 0);
  const top = filled[0];
  const middle = Math.round((top + filled[filled.length - 1]) / 2);
  const left = Math.min(...filled.map((index) => baseLines[index].search(/\S/)));
  const right = Math.max(...filled.map((index) => baseLines[index].trimEnd().length));

  function put(line, column, character) {
    const padded = line.padEnd(column + 1);
    return padded.slice(0, column) + character + padded.slice(column + 1);
  }

  // Cílios de cima: acompanham a curva da pálpebra superior.
  const lashed = baseLines.slice();
  for (let row = top; row <= middle - 4; row += 2) {
    const start = baseLines[row].search(/\S/);
    const end = baseLines[row].trimEnd().length;
    lashed[row] = put(put(lashed[row], start - 2, "\\"), end + 1, "/");
  }
  const centre = Math.round((baseLines[top].search(/\S/) + baseLines[top].trimEnd().length) / 2);
  lashed[top - 1] = put(put(put(lashed[top - 1], centre - 7, "\\"), centre, "|"), centre + 7, "/");

  const opened = lashed.join("\n");
  eye.textContent = opened;
  // Cada quadro mantém o mesmo número de linhas e a mesma largura, para a página não se mexer.
  function frame(build) {
    const lines = baseLines.map(build);
    lines[0] = " ".repeat(right);
    lines[lines.length - 1] = baseLines[baseLines.length - 1];
    return lines.join("\n");
  }

  const half = frame((line, index) => (Math.abs(index - middle) <= 4 ? lashed[index] : ""));
  const closed = frame((line, index) => {
    const distance = Math.abs(index - middle);
    if (distance === 0) return " ".repeat(left) + ".".repeat(right - left);
    if (distance === 1) return " ".repeat(left + 8) + ".".repeat(right - left - 16);
    if (index === middle + 2) {
      // Cílios caídos com a pálpebra fechada.
      let lashes = "";
      const mid = Math.round((left + right) / 2);
      for (let column = left + 6; column <= right - 6; column += 6) {
        lashes = put(lashes, column, column < mid - 2 ? "/" : column > mid + 2 ? "\\" : "|");
      }
      return lashes;
    }
    return "";
  });

  // Ponto cego: com o olho fechado de propósito, uma palavra aparece sob a pálpebra.
  const hiddenWord = "ponto cego: chave 7";
  let held = false;
  let caption = null;
  window.fecharOlho = (shut) => {
    held = Boolean(shut);
    eye.textContent = held ? closed : opened;
    if (held && !caption) {
      caption = document.createElement("p");
      caption.className = "eye-word";
      caption.textContent = hiddenWord;
      eye.after(caption);
    } else if (!held && caption) {
      caption.remove();
      caption = null;
    }
    return held;
  };

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function blink() {
    if (held) return;
    for (const [art, ms] of [[half, 70], [closed, 120], [half, 70]]) {
      if (held) return;
      eye.textContent = art;
      await wait(ms);
    }
    if (!held) eye.textContent = opened;
  }

  async function loop() {
    for (;;) {
      await wait(2500 + Math.random() * 3500);
      if (document.hidden) continue;
      await blink();
      if (Math.random() < 0.25) {
        await wait(160);
        await blink();
      }
    }
  }

  loop();
})();
