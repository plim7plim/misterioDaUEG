// Troca de tela suave: a pagina some em fade antes de abrir a proxima (a nova entra em fade pelo CSS).
(function transicaoDePagina() {
  const reduzido = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Tambem usada por quem navega por codigo (botao "sair"): window.irPara(url).
  function irPara(url) {
    if (reduzido) { location.href = url; return; }
    document.body.classList.add("saindo");
    window.setTimeout(() => { location.href = url; }, 200);
  }
  window.irPara = irPara;
  if (reduzido) return;
  document.addEventListener("click", (evento) => {
    if (evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    const link = evento.target.closest && evento.target.closest("a[href]");
    if (!link || link.target || link.hasAttribute("download")) return;
    const destino = new URL(link.href, location.href);
    if (destino.origin !== location.origin || destino.protocol.indexOf("http") !== 0) return;
    if (destino.pathname === location.pathname && destino.search === location.search) return;
    evento.preventDefault();
    irPara(destino.href);
  });
  window.addEventListener("pageshow", () => document.body.classList.remove("saindo"));
})();
