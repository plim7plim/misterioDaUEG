"use strict";

// Miniplayer de jazz: toca em todas as páginas e continua de onde parou ao trocar de página.
(function miniplayer() {
  const faixas = [
    { arquivo: "/assets/musica/01-calm.mp3", titulo: "Calm", artista: "Wayne Shorter" },
    { arquivo: "/assets/musica/02-hier-encore.mp3", titulo: "Hier encore", artista: "Charles Aznavour" },
    { arquivo: "/assets/musica/03-rooms.mp3", titulo: "ROOMS", artista: "loopgarden" },
    { arquivo: "/assets/musica/04-film-noir.m4a", titulo: "Film Noir", artista: "Scott Hallgren" },
    { arquivo: "/assets/musica/05-femme-fatale.mp3", titulo: "Femme fatale", artista: "loopgarden" },
  ];
  const chave = "arquivo7-musica";

  function ler() {
    try { return JSON.parse(localStorage.getItem(chave)) || {}; }
    catch { return {}; }
  }

  const salvo = ler();
  let atual = Number.isInteger(salvo.i) && salvo.i >= 0 && salvo.i < faixas.length ? salvo.i : 0;
  // Começa em silêncio: o som só toca depois que a pessoa aperta play (e passa a lembrar dessa escolha).
  let pausado = salvo.paused !== false;
  let volume = typeof salvo.vol === "number" ? Math.min(1, Math.max(0, salvo.vol)) : 0.4;
  let retomar = typeof salvo.t === "number" ? salvo.t : 0;

  const audio = new Audio();
  audio.preload = "auto";
  audio.volume = volume;

  function gravar() {
    try {
      localStorage.setItem(chave, JSON.stringify({ i: atual, t: audio.currentTime || retomar, paused: pausado, vol: volume }));
    } catch { /* sem armazenamento, a música continua tocando */ }
  }

  function el(tag, classe, texto) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  function botao(texto, rotulo, acao, classe) {
    const b = el("button", "player-botao" + (classe ? " " + classe : ""), texto);
    b.type = "button";
    b.setAttribute("aria-label", rotulo);
    b.addEventListener("click", acao);
    return b;
  }

  function tempo(segundos) {
    if (!Number.isFinite(segundos) || segundos < 0) return "--:--";
    const total = Math.floor(segundos);
    return String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0");
  }

  const barra = el("div", "player");
  barra.setAttribute("role", "group");
  barra.setAttribute("aria-label", "Miniplayer de música");

  // Linha de cima: equalizador, nome da faixa e posição na playlist.
  const equalizador = el("span", "player-eq");
  equalizador.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 5; i += 1) equalizador.append(el("i"));
  const nome = el("span", "player-nome");
  const artista = el("span", "player-artista");
  const titulos = el("span", "player-titulos");
  titulos.append(nome, artista);
  const numero = el("span", "player-numero");
  const topo = el("div", "player-topo");
  topo.append(equalizador, titulos, numero);

  // Linha do meio: tempo e barra de progresso (clique ou arraste para avançar).
  const agora = el("span", "player-tempo", "00:00");
  const duracao = el("span", "player-tempo", "--:--");
  const progresso = el("input", "player-progresso");
  progresso.type = "range";
  progresso.min = "0";
  progresso.max = "1000";
  progresso.value = "0";
  progresso.setAttribute("aria-label", "Progresso da faixa");
  const linhaTempo = el("div", "player-linha");
  linhaTempo.append(agora, progresso, duracao);

  // Linha de baixo: controles, lista e volume.
  const bAnterior = botao("|<", "Faixa anterior", () => trocar(atual - 1, true));
  const bPausa = botao("||", "Pausar", alternar, "player-principal");
  const bProxima = botao(">|", "Próxima faixa", () => trocar(atual + 1, true));
  const bLista = botao("lista", "Mostrar ou esconder a lista de faixas", () => {
    lista.hidden = !lista.hidden;
    bLista.setAttribute("aria-expanded", String(!lista.hidden));
  });
  bLista.setAttribute("aria-expanded", "false");
  const volumeRotulo = el("span", "player-volume-rotulo", "vol");
  const deslize = el("input", "player-volume");
  deslize.type = "range";
  deslize.min = "0";
  deslize.max = "100";
  deslize.value = String(Math.round(volume * 100));
  deslize.setAttribute("aria-label", "Volume");
  const volumeTexto = el("span", "player-volume-texto");
  const controles = el("div", "player-controles");
  const grupoVolume = el("span", "player-grupo-volume");
  grupoVolume.append(volumeRotulo, deslize, volumeTexto);
  controles.append(bAnterior, bPausa, bProxima, bLista, grupoVolume);

  const lista = el("ol", "player-lista");
  lista.hidden = true;
  const itens = faixas.map((faixa, indice) => {
    const item = el("li");
    const b = el("button", "player-item", faixa.titulo + " · " + faixa.artista);
    b.type = "button";
    b.addEventListener("click", () => trocar(indice, true));
    item.append(b);
    lista.append(item);
    return item;
  });

  barra.append(lista, topo, linhaTempo, controles);
  document.body.append(barra);

  function desenhar() {
    const faixa = faixas[atual];
    nome.textContent = faixa.titulo;
    artista.textContent = faixa.artista;
    numero.textContent = String(atual + 1).padStart(2, "0") + " / " + String(faixas.length).padStart(2, "0");
    bPausa.textContent = pausado ? ">" : "||";
    bPausa.setAttribute("aria-label", pausado ? "Tocar" : "Pausar");
    barra.classList.toggle("pausado", pausado);
    volumeTexto.textContent = Math.round(volume * 100) + "%";
    deslize.value = String(Math.round(volume * 100));
    itens.forEach((item, indice) => item.classList.toggle("atual", indice === atual));
  }

  function carregar(indice, inicio) {
    atual = (indice + faixas.length) % faixas.length;
    audio.src = faixas[atual].arquivo;
    retomar = inicio || 0;
    progresso.value = "0";
    agora.textContent = tempo(retomar);
    duracao.textContent = "--:--";
    desenhar();
  }

  function tocar() {
    const promessa = audio.play();
    if (promessa && promessa.catch) promessa.catch(esperarGesto);
  }

  // Navegadores bloqueiam som automático: se for bloqueado, começa no primeiro toque ou tecla.
  let aguardando = false;
  function esperarGesto() {
    if (aguardando || pausado) return;
    aguardando = true;
    const iniciar = () => {
      aguardando = false;
      for (const tipo of ["pointerdown", "keydown", "touchstart"]) window.removeEventListener(tipo, iniciar, true);
      if (!pausado) tocar();
    };
    for (const tipo of ["pointerdown", "keydown", "touchstart"]) window.addEventListener(tipo, iniciar, true);
  }

  function trocar(indice, forcarTocar) {
    carregar(indice, 0);
    if (forcarTocar) pausado = false;
    desenhar();
    if (!pausado) tocar();
    gravar();
  }

  function alternar() {
    pausado = !pausado;
    if (pausado) audio.pause(); else tocar();
    desenhar();
    gravar();
  }

  function definirVolume(valor) {
    volume = Math.min(1, Math.max(0, valor));
    audio.volume = volume;
    desenhar();
    gravar();
  }

  deslize.addEventListener("input", () => definirVolume(Number(deslize.value) / 100));

  let arrastando = false;
  progresso.addEventListener("input", () => {
    arrastando = true;
    if (Number.isFinite(audio.duration)) agora.textContent = tempo(audio.duration * Number(progresso.value) / 1000);
  });
  progresso.addEventListener("change", () => {
    arrastando = false;
    if (Number.isFinite(audio.duration)) audio.currentTime = audio.duration * Number(progresso.value) / 1000;
    gravar();
  });

  audio.addEventListener("loadedmetadata", () => {
    duracao.textContent = tempo(audio.duration);
    if (retomar > 0 && retomar < (audio.duration || Infinity) - 2) audio.currentTime = retomar;
    retomar = 0;
  });
  audio.addEventListener("timeupdate", () => {
    if (arrastando || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    agora.textContent = tempo(audio.currentTime);
    progresso.value = String(Math.round(audio.currentTime / audio.duration * 1000));
  });
  audio.addEventListener("play", () => barra.classList.add("tocando"));
  audio.addEventListener("pause", () => barra.classList.remove("tocando"));
  audio.addEventListener("ended", () => trocar(atual + 1, false));
  window.setInterval(() => { if (!audio.paused) gravar(); }, 1000);
  window.addEventListener("pagehide", gravar);
  // Outra fonte de som na página (a fita de V. nos acervos) pausa o miniplayer para não tocarem juntos.
  document.addEventListener("arquivo7-outro-som", () => { if (!pausado) alternar(); });

  carregar(atual, retomar);
  if (!pausado) tocar();
})();
