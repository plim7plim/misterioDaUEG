"use strict";

// Desafio 7 (A Verdade): três etapas. O texto das peças, o gabarito e o código vêm do servidor,
// e só quem concluiu os seis primeiros enxerga o livro. Aqui só se desenha e se envia.
(function finalScreen() {
  function el(tag, classe, texto) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  function relogio(segundos) {
    const m = String(Math.floor(segundos / 60)).padStart(2, "0");
    const s = String(segundos % 60).padStart(2, "0");
    return m + ":" + s;
  }

  // Revelação final (texto vindo do servidor) dentro de um bloco <pre>.
  window.mostrarRevelacaoFinal = async (nome, destino) => {
    try {
      const estado = await fetchFinalState(nome);
      if (estado && estado.revelacao) destino.textContent = estado.revelacao;
    } catch { /* o resto do jogo segue sem o texto */ }
  };

  window.montarFinal = async (nome, area, aoConcluir) => {
    let relogioTimer = 0;
    const parar = () => { if (relogioTimer) { window.clearInterval(relogioTimer); relogioTimer = 0; } };

    async function abrir(mensagemInicial) {
      parar();
      area.replaceChildren(el("p", "answer-status", "Abrindo o livro..."));
      let estado;
      try {
        estado = await fetchFinalState(nome);
      } catch {
        area.replaceChildren(el("p", "answer-status", "Não foi possível abrir o livro agora. Recarregue a página para tentar de novo."));
        return;
      }
      if (!estado) {
        area.replaceChildren(el("p", "answer-status", "O livro só abre para quem concluiu os seis primeiros arquivos."));
        return;
      }
      if (estado.etapa === 4) {
        aoConcluir(null, estado.revelacao);
        return;
      }
      desenhar(estado, mensagemInicial);
    }

    function desenhar(estado, mensagemInicial) {
      const etapa = estado.etapa;
      const intro = el("p", "livro-intro", estado.intro || "");
      const lista = el("div", "livro-pecas");
      const caixas = [];
      for (const peca of estado.pecas || []) {
        const cartao = el(etapa === 1 ? "label" : "div", "livro-peca");
        const topo = el("strong", "", peca.titulo);
        if (etapa === 1) {
          const caixa = document.createElement("input");
          caixa.type = "checkbox";
          caixa.value = String(peca.id);
          caixa.setAttribute("aria-label", peca.titulo + " é autêntica");
          caixas.push(caixa);
          const cabeca = el("span", "livro-cabeca");
          cabeca.append(caixa, topo, el("em", "", " autêntica"));
          cartao.append(cabeca);
        } else {
          cartao.append(topo);
        }
        cartao.append(el("pre", "", peca.texto));
        lista.append(cartao);
      }

      const form = document.createElement("form");
      form.className = "livro-form";
      const enunciado = el("p", "livro-enunciado", estado.enunciado || "");
      enunciado.firstChild && enunciado.classList.add("answer-status");
      const status = el("p", "answer-status livro-status");
      status.setAttribute("role", "status");
      const enviar = el("button", "", "Conferir");
      enviar.type = "submit";

      let campos = [];
      const blocos = [];
      if (etapa === 2) {
        const chave = document.createElement("input");
        chave.type = "text";
        chave.autocomplete = "off";
        chave.maxLength = 12;
        chave.required = true;
        chave.id = "final-chave";
        const dono = document.createElement("input");
        dono.type = "text";
        dono.autocomplete = "off";
        dono.maxLength = 32;
        dono.required = true;
        dono.id = "final-dono";
        const l1 = el("label", "", "Chave de revisão");
        l1.htmlFor = "final-chave";
        const l2 = el("label", "", "A quem pertence");
        l2.htmlFor = "final-dono";
        blocos.push(l1, chave, l2, dono);
        campos = [chave, dono];
      }
      let lacre = null;
      let opcoes = [];
      if (etapa === 3) {
        const grupo = el("div", "livro-opcoes");
        for (const opcao of estado.opcoes || []) {
          const rotulo = el("label", "livro-opcao");
          const radio = document.createElement("input");
          radio.type = "radio";
          radio.name = "final-opcao";
          radio.value = String(opcao.id);
          rotulo.append(radio, el("span", "", " " + opcao.texto));
          grupo.append(rotulo);
          opcoes.push(radio);
        }
        lacre = document.createElement("input");
        lacre.type = "text";
        lacre.inputMode = "numeric";
        lacre.autocomplete = "off";
        lacre.maxLength = 60;
        lacre.id = "final-lacre";
        const rotuloLacre = el("label", "", "O lacre: as seis sequências de números que V. deixou nas cartas de 1 a 6, em ordem");
        rotuloLacre.htmlFor = "final-lacre";
        rotuloLacre.hidden = true;
        lacre.hidden = true;
        for (const radio of opcoes) {
          radio.addEventListener("change", () => {
            const mostrar = radio.checked && radio.value === "4";
            if (radio.checked) { rotuloLacre.hidden = !mostrar; lacre.hidden = !mostrar; }
          });
        }
        blocos.push(grupo, rotuloLacre, lacre);
        campos = [lacre];
      }

      form.append(...blocos, el("div", "answer-controls"));
      form.lastChild.append(enviar);
      form.append(status);
      const caderno = el("a", "livro-caderno", "[ consultar minhas evidências ]");
      caderno.href = "/acervos/#minhas-evidencias";
      caderno.target = "_blank";
      caderno.rel = "noopener";
      caderno.setAttribute("aria-label", "Consultar minhas evidências em outra aba");
      form.prepend(caderno);

      function esperar(segundos) {
        parar();
        let falta = segundos;
        const pintar = () => {
          if (falta <= 0) {
            parar();
            enviar.disabled = false;
            status.textContent = "";
            return;
          }
          enviar.disabled = true;
          status.textContent = "Aguardem " + relogio(falta) + " antes de tentar de novo.";
          falta -= 1;
        };
        pintar();
        relogioTimer = window.setInterval(pintar, 1000);
      }

      form.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        enviar.disabled = true;
        status.textContent = "Conferindo...";
        let resposta;
        let extra = null;
        if (etapa === 1) {
          resposta = caixas.filter((c) => c.checked).map((c) => c.value).join(",");
          if (!resposta) { status.textContent = "Marquem ao menos uma peça."; enviar.disabled = false; return; }
        } else if (etapa === 2) {
          resposta = campos[0].value;
          extra = campos[1].value;
        } else {
          const escolhida = opcoes.find((o) => o.checked);
          if (!escolhida) { status.textContent = "Escolham uma opção."; enviar.disabled = false; return; }
          resposta = escolhida.value;
          extra = lacre.value;
        }
        let resultado;
        try {
          resultado = await tryFinal(nome, etapa, resposta, extra);
        } catch {
          status.textContent = "Não foi possível conferir agora. Tentem de novo.";
          enviar.disabled = false;
          return;
        }
        if (resultado.ok && resultado.etapa === 4) {
          parar();
          aoConcluir(resultado.codigo, resultado.revelacao);
          return;
        }
        if (resultado.ok) {
          await abrir(resultado.mensagem || "");
          return;
        }
        if (resultado.etapa && resultado.etapa !== etapa) {
          await abrir("");
          return;
        }
        enviar.disabled = false;
        if (resultado.espera > 0) {
          esperar(resultado.espera);
          return;
        }
        status.textContent = resultado.mensagem
          || (etapa === 1 ? "Alguma peça está errada. Releiam com calma." : "Não é isso. Releiam o quadro e as peças.");
        if (resultado.fim_ruim) status.classList.add("livro-fim-ruim");
        else status.classList.remove("livro-fim-ruim");
      });

      const pecasBloco = el("details", "livro-detalhe");
      pecasBloco.open = true;
      pecasBloco.append(el("summary", "", "Livro de Revisões · " + (estado.pecas || []).length + " peças"), lista);
      const partes = [intro, pecasBloco];
      if (estado.quadro) partes.push(el("pre", "livro-quadro", estado.quadro));
      if (mensagemInicial) partes.push(el("p", "answer-status livro-ok", mensagemInicial));
      partes.push(enunciado, form);
      area.replaceChildren(...partes);
      if (estado.espera > 0) esperar(estado.espera);
    }

    await abrir("");
  };
})();
