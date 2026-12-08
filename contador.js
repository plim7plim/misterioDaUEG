"use strict";

// Contador regressivo da semana, desenhado em pontos como o resto do site.
// A contagem fica parada em 7 dias enquanto inicioDaContagem for null.
// Para começar, troque null pela data de início, por exemplo new Date("2026-12-14T08:00:00-03:00"):
// o relógio passa a descer a partir daí e encerra 7 dias depois (horário de Brasília).
const inicioDaContagem = null;
const fimDaSemana = new Date((inicioDaContagem ? inicioDaContagem.getTime() : Date.now()) + 7 * 86400000);

(function contador() {
  const header = document.querySelector("header");
  if (!header) return;

  // Fonte 5x7: cada "#" vira um ponto.
  const glyphs = {
    "0": [" ### ", "#   #", "#  ##", "# # #", "##  #", "#   #", " ### "],
    "1": ["  #  ", " ##  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
    "2": [" ### ", "#   #", "    #", "   # ", "  #  ", " #   ", "#####"],
    "3": [" ### ", "#   #", "    #", "  ## ", "    #", "#   #", " ### "],
    "4": ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "],
    "5": ["#####", "#    ", "#### ", "    #", "    #", "#   #", " ### "],
    "6": ["  ## ", " #   ", "#    ", "#### ", "#   #", "#   #", " ### "],
    "7": ["#####", "    #", "   # ", "  #  ", " #   ", " #   ", " #   "],
    "8": [" ### ", "#   #", "#   #", " ### ", "#   #", "#   #", " ### "],
    "9": [" ### ", "#   #", "#   #", " ####", "    #", "   # ", " ##  "],
    ":": ["   ", "   ", " # ", "   ", " # ", "   ", "   "],
  };
  const labels = ["dias", "horas", "minutos", "segundos"];

  const box = document.createElement("div");
  box.className = "contador";
  box.setAttribute("role", "timer");
  const topo = document.createElement("div");
  topo.className = "contador-topo";
  const titulo = document.createElement("span");
  titulo.textContent = "▸ TEMPO RESTANTE";
  const quando = document.createElement("span");
  quando.className = "contador-quando";
  const fimTexto = fimDaSemana.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
    + " às " + String(fimDaSemana.getHours()).padStart(2, "0") + "h";
  quando.textContent = inicioDaContagem ? "encerra em " + fimTexto : "a contagem ainda não começou";
  topo.append(titulo, quando);
  const art = document.createElement("pre");
  art.className = "contador-pontos";
  art.setAttribute("aria-hidden", "true");
  const barra = document.createElement("div");
  barra.className = "contador-barra";
  barra.setAttribute("aria-hidden", "true");
  box.append(topo, art, barra);
  const wordmarks = header.querySelector(".wordmarks");
  (wordmarks || header).after(box);

  function pad2(number) {
    return String(number).padStart(2, "0");
  }

  // Ponto aceso (●) ou apagado (·), como um painel de LEDs. Os apagados ficam escuros.
  function led(texto) {
    return texto.replace(/#/g, "●").replace(/ /g, "<i>·</i>");
  }

  function draw() {
    const parado = !inicioDaContagem || Date.now() < inicioDaContagem.getTime();
    const agora = parado ? (inicioDaContagem ? inicioDaContagem.getTime() : Date.now()) : Date.now();
    const left = parado ? 7 * 86400000 : Math.max(0, fimDaSemana.getTime() - agora);
    const total = Math.floor(left / 1000);
    const parts = [
      Math.floor(total / 86400),
      Math.floor((total % 86400) / 3600),
      Math.floor((total % 3600) / 60),
      total % 60,
    ];
    const text = parts.map(pad2).join(":");
    const rows = [];
    for (let row = 0; row < 7; row += 1) {
      rows.push(Array.from(text, (ch) => led(glyphs[ch][row])).join("<i>·</i>"));
    }
    // Rótulos centralizados embaixo de cada grupo de dois dígitos (11 colunas), separados por 5 colunas.
    const caption = labels.map((label) => {
      const space = 11 - label.length;
      const before = Math.floor(space / 2);
      return " ".repeat(before) + label + " ".repeat(space - before);
    }).join("     ");
    art.innerHTML = rows.join("\n") + "\n\n<span class=\"contador-rotulos\">" + caption + "</span>";

    const semana = 7 * 86400000;
    const passou = Math.min(1, Math.max(0, (agora - (fimDaSemana.getTime() - semana)) / semana));
    const celulas = 20;
    const acesas = Math.round(passou * celulas);
    barra.innerHTML = "[ " + "●".repeat(acesas) + "<i>" + "·".repeat(celulas - acesas) + "</i> ] "
      + Math.round(passou * 100) + "% da semana já passou";
    if (parado) quando.textContent = "a contagem ainda não começou";
    else quando.textContent = "encerra em " + fimTexto;

    box.setAttribute("aria-label", parts[0] + " dias, " + parts[1] + " horas, " + parts[2] + " minutos e " + parts[3] + " segundos");
  }

  draw();
  window.setInterval(draw, 1000);
})();
