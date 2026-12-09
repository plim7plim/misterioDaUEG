// Uma pata e seus patinhos que seguem o cursor na página de créditos.
// Desenho em SVG, preto e branco como o resto do site. Sem som.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const NS = "http://www.w3.org/2000/svg";
  // Pato virado para a direita. As pernas trocam de posição enquanto anda.
  const desenho = `
    <path d="M6 19 L2 14.5 L8.5 16.5" />
    <ellipse cx="15" cy="20" rx="10.5" ry="6.8" />
    <path class="asa" d="M9 19.5 Q15 15.5 19.5 20.5" fill="none" />
    <circle cx="22.5" cy="10.5" r="5.6" />
    <path class="bico" d="M27.6 9.6 L31.6 11.3 L27.6 13 Z" />
    <circle class="olho" cx="24.2" cy="9.4" r="1.05" />
    <g class="perna-a"><path d="M12 26.5 L11 30.5 M9.5 30.5 L12.5 30.5" fill="none" /></g>
    <g class="perna-b"><path d="M18 26.5 L19 30.5 M17.5 30.5 L20.5 30.5" fill="none" /></g>`;

  const camada = document.createElement("div");
  camada.className = "bichinhos";
  camada.setAttribute("aria-hidden", "true");
  document.body.appendChild(camada);

  // Pata na frente, três patinhos atrás.
  const tamanhos = [44, 28, 26, 24];
  const patos = tamanhos.map((t, i) => {
    const el = document.createElementNS(NS, "svg");
    el.setAttribute("viewBox", "0 0 32 32");
    el.setAttribute("width", t);
    el.setAttribute("height", t);
    el.setAttribute("class", "pato");
    el.innerHTML = desenho;
    camada.appendChild(el);
    return {
      el, t,
      x: innerWidth - 80 - i * 26,
      y: innerHeight - 70,
      dir: -1,
      andando: false,
      fase: Math.random() * 6,
      vel: i === 0 ? 260 : 300,
      folga: i === 0 ? 34 : 6 + t * 0.9,
    };
  });

  let alvo = null;
  const mira = (x, y) => { alvo = { x, y }; };
  addEventListener("mousemove", (e) => mira(e.clientX, e.clientY), { passive: true });
  addEventListener("touchstart", (e) => { const p = e.touches[0]; if (p) mira(p.clientX, p.clientY); }, { passive: true });
  addEventListener("touchmove", (e) => { const p = e.touches[0]; if (p) mira(p.clientX, p.clientY); }, { passive: true });
  addEventListener("resize", () => {
    for (const p of patos) {
      p.x = Math.min(p.x, innerWidth - p.t);
      p.y = Math.min(p.y, innerHeight - p.t);
    }
  });

  let antes = performance.now();
  const passo = (agora) => {
    const dt = Math.min(0.05, (agora - antes) / 1000);
    antes = agora;

    patos.forEach((p, i) => {
      // A pata segue o cursor; cada patinho segue quem está na frente.
      const frente = i === 0 ? alvo : { x: patos[i - 1].x, y: patos[i - 1].y + (patos[i - 1].t - p.t) };
      p.andando = false;
      if (frente) {
        const dx = frente.x - p.x - p.t / 2 * (i === 0 ? 1 : 0);
        const dy = frente.y - p.y - p.t * (i === 0 ? 0.9 : 0);
        const dist = Math.hypot(dx, dy);
        if (dist > p.folga) {
          const anda = Math.min(dist - p.folga, p.vel * dt * Math.min(1, dist / 120 + 0.35));
          p.x += (dx / dist) * anda;
          p.y += (dy / dist) * anda;
          p.andando = anda > 0.15;
          if (Math.abs(dx) > 2) p.dir = dx > 0 ? 1 : -1;
        }
      }
      if (p.andando) p.fase += dt * 16;
      const pulo = p.andando ? Math.abs(Math.sin(p.fase)) * p.t * 0.12 : 0;
      p.el.classList.toggle("passo", p.andando && Math.sin(p.fase) > 0);
      p.el.style.transform =
        `translate(${p.x.toFixed(1)}px, ${(p.y - pulo).toFixed(1)}px) scaleX(${p.dir})`;
    });
    requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
})();
