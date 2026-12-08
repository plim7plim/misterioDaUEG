"use strict";

(function archivesScreen() {
  const name = readSetting(storageKeys.session);
  if (!name) {
    location.replace("/");
    return;
  }

  // Cada capítulo guarda fotos (arquivos em /acervos/N/) e documentos de texto.
  // As fotos são opcionais: sem o arquivo, aparece "imagem em recuperação".
  const chapters = [
    { title: "A Fita", photos: [["foto-1.webp", "A fita, como V. a deixou: a trilha estourada."]],
      docs: [["FICHA DA FITA", "origem: playlist sem nome\nconteúdo: mensagem de V., íntegra\nestado: não apagar\n\nobservação riscada: circular com cautela"]] },
    { title: "A Última Gravação", photos: [["foto-1.png", "A sala da conversa. A mesa, o gravador e o chapéu esquecido."]],
      docs: [["REGISTRO 25-0211 · versão em circulação", "tipo: remoção de contribuições do acervo\ndata: 11/03/2025\nresponsável: V.\nmotivo: \"sabotagem da coleção\"\nitens removidos: 14 ◈ fotografias, 3 depoimentos\n\nassinatura: (digitada)  V.", "/acervos/2/registro-25-0211-em-circulacao.pdf"], ["ATA · REC_02", "duração: 01:11\nparticipantes: V. e ██████\nsituação: revista antes de circular\n\ncópia única conhecida. Não existe outra."]] },
    { title: "Os Apagados", photos: [["foto-1.webp", "O arquivo com a pessoa apagada."]],
      docs: [["COMPARATIVO · 25-0211", "versão A  responsável: ██████\nversão B  responsável: V.\n\ndata A: 11/02    data B: 11/03\nassinatura A: à mão    assinatura B: digitada\n\nconclusão: a versão B foi escrita depois."]] },
    { title: "O Ponto Cego", photos: [["foto-1.png", "O ponto de onde ninguém observa."]],
      docs: [["ANOTAÇÃO DE CAMPO", "sem câmeras. sem janelas voltadas.\ncópias entregues: 3\n\nnão anotar nomes.\nnão voltar duas vezes na mesma semana."]] },
    { title: "O Informante", photos: [["foto-2.png", "A testemunha. Ninguém sabe o nome dela, e ela pediu que fosse assim."], ["foto-1.png", "Quem viu, e escolheu não desviar o olhar."]],
      docs: [["DEPOIMENTO · fragmento 1 de 3", "… eu vi quando ele trocou o nome. Foi numa terça, depois do expediente. Não sabia a quem contar, então contei a quem também tinha perdido uma foto …"],
        ["FICHA · A TESTEMUNHA", "função: catalogar as fotos deixadas pelos estudantes (turno da noite)\nfichas catalogadas por noite: 31 ◈\nvínculo com o Olho: nenhum registro oficial\nvista pela última vez: de perfil, saindo do arquivo, sem pressa\n\nobservação de V.: ela nunca quis ser lembrada pelo rosto. Pediu que a imagem ficasse na sombra. Eu cumpri o pedido."],
        ["NOTA DE V. · sobre o Informante", "Ela trabalhava de noite, quando o arquivo ficava vazio e a única luz era a das fichas. Foi assim que viu o Curador trocar um nome e apagar uma foto sem avisar ninguém.\n\nNão me procurou por coragem. Procurou porque era a única que ainda lembrava como o Olho tinha começado, e porque eu era o único que ainda lembrava com ela.\n\nO que ela guardou, deixou escondido onde só olha quem não tem pressa. Pediu que ninguém entregasse nada a quem lê o placar. Eu ainda não entendia o motivo. Entendo agora."]] },
    { title: "A Armadilha", photos: [["foto-1.png", "O olho, de perto."], ["foto-2.png", "Ele nunca esteve sozinho olhando."]],
      docs: [["REGISTRO DE ACESSO · placar", "leitura: contínua\norigem: sala do Curador\nfinalidade: acompanhar os investigadores\n\nobservação: reativar a trilha original."]] },
    { title: "A Verdade", photos: [["foto-1.png", "Os que guardam o Olho."]],
      docs: [["PROTOCOLO ZERO · rascunho", "1. consolidar a versão oficial\n2. recolher as cópias restantes\n3. encerrar o caso\n\nstatus: interrompido"]] },
  ];

  const pageStatus = document.querySelector("#status");
  const container = document.querySelector("#capitulos");
  document.querySelector("#player-name").textContent = name;
  document.querySelector("#logout").addEventListener("click", () => {
    leaveGame();
    location.href = "/";
  });

  function pad(number) {
    return "Capítulo " + number;
  }

  function lockedChapter(number) {
    const section = document.createElement("section");
    section.className = "capitulo locked";
    const title = document.createElement("h2");
    title.textContent = pad(number) + " · trancado";
    const note = document.createElement("p");
    note.className = "meta";
    note.textContent = "Resolva o enigma " + number + " para abrir este capítulo.";
    section.append(title, note);
    return section;
  }

  function photo(number, [file, caption]) {
    const figure = document.createElement("figure");
    figure.className = "foto";
    const image = document.createElement("img");
    image.alt = caption;
    image.loading = "lazy";
    image.src = "/acervos/" + number + "/" + file;
    image.addEventListener("error", () => {
      const missing = document.createElement("div");
      missing.className = "foto-falta";
      missing.textContent = "imagem em recuperação";
      image.replaceWith(missing);
    });
    const label = document.createElement("figcaption");
    label.textContent = caption;
    figure.append(image, label);
    return figure;
  }

  function openChapter(number, letter) {
    const data = chapters[number - 1];
    const section = document.createElement("section");
    section.className = "capitulo";
    const title = document.createElement("h2");
    title.textContent = pad(number) + " · " + data.title;
    section.append(title);

    if (letter) {
      const details = document.createElement("details");
      details.className = "carta-capitulo";
      const summary = document.createElement("summary");
      const code = document.createElement("strong");
      code.className = "codigo";
      code.textContent = letter.codigo;
      summary.append("carta " + number + " · ", code);
      details.append(summary);
      for (const paragraph of letter.texto.split(/\n\s*\n/)) {
        const line = document.createElement("p");
        line.textContent = paragraph;
        details.append(line);
      }
      section.append(details);
    }

    const gallery = document.createElement("div");
    gallery.className = "galeria";
    for (const item of data.photos) gallery.append(photo(number, item));
    section.append(gallery);

    for (const [heading, body, pdf] of data.docs) {
      const doc = document.createElement("div");
      doc.className = "documento";
      const label = document.createElement("strong");
      label.textContent = heading;
      const text = document.createElement("pre");
      text.textContent = body;
      doc.append(label, text);
      if (pdf) {
        const link = document.createElement("a");
        link.href = pdf;
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = "abrir o documento (PDF)";
        doc.append(link);
      }
      section.append(doc);
    }
    return section;
  }

  async function start() {
    let row;
    try {
      row = await findPlayer(name);
    } catch {
      pageStatus.textContent = "Não foi possível conferir seu progresso. Recarregue a página.";
      return;
    }
    if (!row) {
      leaveGame();
      location.replace("/");
      return;
    }

    let opened = 0;
    for (let number = 1; number <= 7; number += 1) {
      if (!(row.solved & (1 << (number - 1)))) {
        container.append(lockedChapter(number));
        continue;
      }
      let letter = null;
      try {
        letter = await fetchLetter(name, number);
      } catch {
        pageStatus.textContent = "Não foi possível buscar algumas cartas. Recarregue a página.";
      }
      container.append(openChapter(number, letter));
      opened += 1;
    }
    document.querySelector("#chapter-count").textContent = opened + " / 7";
  }

  start();
})();
