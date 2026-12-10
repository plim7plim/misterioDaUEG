"use strict";

// O Curador fala com os jogadores. Uma mensagem por etapa (quantos enigmas já foram resolvidos),
// no tom que a carta 2 descreve: formal, prestativo, sem ameaça aberta, "medida de proteção".
// Nada aqui é resposta de enigma. Só aparece o texto da etapa atual; {nome} vira o apelido do jogador.
(function curador() {
  const mensagens = [
    { de: "Curadoria", texto: "Bem-vindo, {nome}. O Olho acompanha com interesse a chegada de vocês.\n\nSe algo parecer confuso, a curadoria está à disposição. Não é preciso procurar em outro lugar." },
    { de: "Curadoria", texto: "Recebemos o seu primeiro registro, {nome}. É comum que novos investigadores se animem com uma playlist.\n\nPeço cautela: nem tudo o que circula foi escrito por quem diz ter escrito. Se encontrarem algo estranho, tragam à curadoria antes de espalhar." },
    { de: "Curadoria", texto: "Vocês ouviram uma conversa. Gravações são fáceis de tirar do contexto, e quem as ouve costuma tirar conclusões sobre pessoas que não podem se explicar.\n\nEntregar o material à curadoria é uma medida de proteção para todos." },
    { de: "O Curador", texto: "Já viram as duas versões do registro, {nome}. Compreendo a confusão. As cópias antigas estão desatualizadas e os registros em circulação foram corrigidos.\n\nInsistir no que foi superado não ajuda ninguém." },
    { de: "O Curador", texto: "O seu ritmo é notável, {nome}. E agora lhes mostraram uma foto escura. Eu não confiaria nela: o que se esconde na sombra costuma ser montagem.\n\nSugiro examiná-la sem pressa e, de preferência, sozinho. Equipes se confundem, e quanto menos gente souber o que cada um encontrou, mais seguro fica. Não há motivo para dividir descobertas com os colegas." },
    { de: "O Curador", texto: "Então era isso que a foto guardava. Uma testemunha. A informante.\n\nDevia ter sido óbvio: as fichas catalogadas à noite, a mesma letra por meses, aquela margem repetida em todas, \"tá frio\". Eu li essas fichas e nunca me perguntei quem as escrevia.\n\nSe descobrirem quem ela é, informem apenas a mim. É uma medida de proteção, inclusive para essa pessoa." },
    { de: "O Curador", texto: "Vocês foram longe demais para continuar sozinhos.\n\nEntreguem o que encontraram e eu cuido do resto. É para o bem de todos. O prazo é o encerramento da semana de calouros." },
    { de: "O Curador", texto: "Protocolo Zero interrompido.\n\nEsta é a última mensagem que envio por este canal. Eu guardava tudo para que nada se perdesse. Vocês guardaram melhor." },
  ];

  const retratoSvg = `<svg viewBox="0 0 160 170" xmlns="http://www.w3.org/2000/svg" role="presentation">
<defs>
<radialGradient id="cu-aura" cx="50%" cy="38%" r="62%"><stop offset="0" stop-color="#4a0e0c" stop-opacity=".75"/><stop offset="1" stop-color="#0d0d0d" stop-opacity="0"/></radialGradient>
<linearGradient id="cu-capa" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#050506"/><stop offset=".3" stop-color="#1b1b20"/><stop offset=".55" stop-color="#0c0c0f"/><stop offset="1" stop-color="#030304"/></linearGradient>
<linearGradient id="cu-cima" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26262c" stop-opacity=".9"/><stop offset=".6" stop-color="#26262c" stop-opacity="0"/></linearGradient>
<radialGradient id="cu-vazio" cx="50%" cy="55%" r="55%"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#000" stop-opacity=".92"/></radialGradient>
<linearGradient id="cu-nevoa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0d0d" stop-opacity="0"/><stop offset="1" stop-color="#0d0d0d"/></linearGradient>
<filter id="cu-b1" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4"/></filter>
<filter id="cu-b2" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="4"/></filter>
<filter id="cu-grao" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .6  0 0 0 0 .6  0 0 0 0 .6  0 0 0 .5 -.12"/></filter>
<clipPath id="cu-recorte"><path id="cu-forma" d="M80 5 C55 11 41 38 39 66 C34 90 14 112 6 170 L154 170 C146 112 126 90 121 66 C119 38 105 11 80 5 Z"/></clipPath>
</defs>
<ellipse cx="80" cy="78" rx="80" ry="84" fill="url(#cu-aura)"/>
<path d="M80 5 C55 11 41 38 39 66 C34 90 14 112 6 170 L154 170 C146 112 126 90 121 66 C119 38 105 11 80 5 Z" fill="none" stroke="#c4271f" stroke-width="3" opacity=".55" filter="url(#cu-b1)"/>
<g clip-path="url(#cu-recorte)">
<rect x="0" y="0" width="160" height="170" fill="url(#cu-capa)"/>
<rect x="0" y="0" width="160" height="90" fill="url(#cu-cima)"/>
<g fill="none" stroke="#000" stroke-linecap="round" opacity=".7">
<path d="M52 112 C46 134 40 154 36 170" stroke-width="5"/><path d="M108 112 C114 134 120 154 124 170" stroke-width="5"/>
<path d="M30 100 C24 128 18 150 14 170" stroke-width="4"/><path d="M130 100 C136 128 142 150 146 170" stroke-width="4"/>
<path d="M80 118 C79 140 80 156 80 170" stroke-width="3"/>
</g>
<g fill="none" stroke="#3a3a42" stroke-linecap="round" opacity=".5">
<path d="M60 116 C57 138 54 156 52 170" stroke-width="1.4"/><path d="M100 116 C103 138 106 156 108 170" stroke-width="1"/><path d="M42 98 C36 124 30 148 26 170" stroke-width="1.2"/>
</g>
<path d="M56 60 C56 38 66 22 80 17 C94 22 104 38 104 60 C106 84 98 106 80 112 C62 106 54 84 56 60 Z" fill="url(#cu-vazio)"/>
<path d="M56 60 C56 38 66 22 80 17" fill="none" stroke="#2c2c33" stroke-width="2" opacity=".7"/>
<g class="cu-olhos">
<g filter="url(#cu-b2)" fill="#ff2a1f" opacity=".75"><ellipse cx="69" cy="64" rx="5" ry="2"/><ellipse cx="91" cy="64" rx="5" ry="2"/></g>
<path d="M63 62 Q69 63 75 66.5 Q69 66 63 62.5 Z" fill="#ff6a48"/><path d="M97 62 Q91 63 85 66.5 Q91 66 97 62.5 Z" fill="#ff6a48"/>
</g>
<rect x="0" y="0" width="160" height="170" filter="url(#cu-grao)" opacity=".5"/>
<rect x="0" y="120" width="160" height="50" fill="url(#cu-nevoa)"/>
</g>
</svg>`;

  // Chamado por desafios.js sempre que a contagem de enigmas resolvidos muda.
  window.mostrarCurador = (resolvidos, nome) => {
    const caixa = document.querySelector("#curador");
    const etapa = mensagens[Math.min(Math.max(resolvidos, 0), mensagens.length - 1)];
    if (!caixa || !etapa) return;
    const topo = document.createElement("p");
    topo.className = "curador-topo";
    topo.textContent = "MENSAGEM · O OLHO · canal da curadoria";
    const corpo = etapa.texto.replace(/\{nome\}/g, nome || "investigador").split(/\n\s*\n/).map((paragrafo) => {
      const linha = document.createElement("p");
      linha.textContent = paragrafo;
      return linha;
    });
    const assinatura = document.createElement("p");
    assinatura.className = "curador-assinatura";
    assinatura.textContent = "— " + etapa.de;
    const retrato = document.createElement("div");
    retrato.className = "curador-figura";
    retrato.setAttribute("aria-hidden", "true");
    retrato.innerHTML = retratoSvg + '<span class="cu-faixa"></span>';
    const texto = document.createElement("div");
    texto.className = "curador-texto";
    texto.append(topo, ...corpo, assinatura);
    caixa.replaceChildren(retrato, texto);
    caixa.hidden = false;
  };
})();
