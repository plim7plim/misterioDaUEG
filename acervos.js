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
    { title: "O Informante",
      fita: { arquivo: "fita-v-lado-b.mp3", titulo: "V. · ARQUIVO 7", etiqueta: "o que eu não disse em voz alta", nota: "Achada entre as fichas da testemunha, sem caixa. Ninguém lembra de ter ouvido o lado B até o fim." },
      photos: [["foto-2.png", "A testemunha. Ninguém sabe o nome dela, e ela pediu que fosse assim."], ["foto-1.png", "Quem viu, e escolheu não desviar o olhar."]],
      docs: [["DEPOIMENTO · fragmento 1 de 3", "… eu vi quando ele trocou o nome. Foi numa terça, depois do expediente. Não sabia a quem contar, então contei a quem também tinha perdido uma foto …"],
        ["FICHA · A TESTEMUNHA", "função: catalogar as fotos deixadas pelos estudantes (turno da noite)\nfichas catalogadas por noite: 31 ◈\nvínculo com o Olho: nenhum registro oficial\nvista pela última vez: de perfil, saindo do arquivo, sem pressa\n\nobservação de V.: ela nunca quis ser lembrada pelo rosto. Pediu que a imagem ficasse na sombra. Eu cumpri o pedido."],
        ["NOTA DE V. · sobre o Informante", "Ela trabalhava de noite, quando o arquivo ficava vazio e a única luz era a das fichas. Foi assim que viu o Curador trocar um nome e apagar uma foto sem avisar ninguém.\n\nNão me procurou por coragem. Procurou porque era a única que ainda lembrava como o Olho tinha começado, e porque eu era o único que ainda lembrava com ela.\n\nO que ela guardou, deixou escondido onde só olha quem não tem pressa. Pediu que ninguém entregasse nada a quem lê o placar. Eu ainda não entendia o motivo. Entendo agora."]] },
    { title: "A Armadilha", photos: [["foto-1.png", "O olho, de perto."], ["foto-2.png", "Ele nunca esteve sozinho olhando."]],
      docs: [["REGISTRO DE ACESSO · placar", "leitura: contínua\norigem: sala do Curador\nfinalidade: acompanhar os investigadores\n\nobservação: reativar a trilha original."]] },
    { title: "A Verdade", photos: [["foto-1.png", "Os que guardam o Olho."]],
      docs: [["PROTOCOLO ZERO · rascunho", "1. consolidar a versão oficial\n2. recolher as cópias restantes\n3. encerrar o caso\n\nstatus: interrompido"]] },
  ];

  // Documentos extras de cada capítulo (mesma ordem de `chapters`). Só texto: nada aqui é resposta de enigma.
  const extras = [
    [
      ["TRANSCRIÇÃO · fita sem rótulo", "[ruído]\n\nSe alguém ainda escuta isto, o Olho ainda existe.\n\n[trecho ilegível]\n\nNão digam meu nome em voz alta. Digam só a letra."],
      ["ETIQUETA ORIGINAL · rasgada", "título: ██████ ████\ndono: V.\nguardada em: gaveta do arquivo\n\nobservação: a etiqueta foi trocada uma vez. Não pelo dono."],
      ["REGISTRO DE EMPRÉSTIMO", "item: fita cassete, lado único\nretirada por: V.\ndevolução: nunca\nbaixa autorizada por: o Curador\n\nobservação: a baixa foi feita depois do desaparecimento."],
      ["BILHETE · deixado junto da fita", "Quem encontrar isto, não rebobine até o fim de uma vez. Ouça devagar. O que importa está nas pausas."],
      ["CRONOLOGIA · O Olho (parcial)", "2023  fundação do coletivo\n2024  primeiro acervo aberto aos estudantes\n2025  caso OLHO-V aberto\n2025  caso OLHO-V encerrado, sem explicação\n2026  investigação reaberta"],
      ["RECORTE · jornal do campus", "COLETIVO ESTUDANTIL ABRE ACERVO DE MEMÓRIAS\n\nGrupo de alunos reúne fotos, depoimentos e projetos que nunca saíram da sala de aula. A coleção fica aberta a quem quiser contribuir.\n\nobservação: nenhuma edição seguinte voltou a citar o grupo."],
    ],
    [
      ["E-MAIL · apagado do servidor", "de: V.\npara: ██████\nassunto: antes que ele chegue\n\nSe você recebeu isto, é porque ainda confio em você. Grave tudo. Se a conversa sair do nosso controle, a gravação é a única coisa que ele não consegue reescrever."],
      ["AUTORIZAÇÃO DE USO DA SALA", "sala: reunião 2\nsolicitante: o Curador\nfinalidade: conversa reservada\n\nobservação: o gravador não constava na lista de equipamentos."],
      ["LISTA DE OBJETOS · sala da conversa", "1 mesa\n2 cadeiras\n1 gravador (ligado)\n1 chapéu (esquecido, sem dono)\n\nnada mais foi encontrado."],
      ["TRECHO · REC_02", "00.00  respiração\n00.14  a porta fecha\n00.31  voz 1  [ininteligível]\n00.48  voz 2  [ininteligível]\n01.11  fim da gravação\n\nobservação: o restante foi cortado antes de circular."],
      ["NOTA DE V. · sobre o gravador", "Deixei ligado de propósito. Ele não ia aceitar que eu gravasse, então não pedi. Foi a única decisão naquela sala que não foi dele."],
    ],
    [
      ["LISTA DE FICHAS REMOVIDAS · amostra", "ficha 08  retrato de turma\nficha 12  festa de abertura\nficha 19  ██████ na biblioteca\nficha 23  depoimento de formando\n\ntotal removido: 14 fotografias, 3 depoimentos"],
      ["OFÍCIO · substituição de autoria", "assunto: troca de responsável\nde: o Curador\nefeito: nome anterior substituído por \"V.\"\nmotivo: não informado\nanexo: nenhum"],
      ["LOG DE EDIÇÃO · registro 25-0211", "criado por: ██████\nalterado por: o Curador\nalteração: campo \"responsável\"\nhorário: depois do expediente\nmáquina: sala do Curador"],
      ["BILHETE · achado dentro de um livro", "Se você encontrou este papel, procure a pessoa cujo nome foi apagado. Ela não sumiu. Foi riscada."],
      ["AVISO · mural dos calouros", "Procura-se ██████, estudante que contribuiu com o primeiro acervo.\n\nQuem souber onde está, avise o Olho.\n\nobservação: o aviso foi retirado do mural no dia seguinte."],
      ["RECORTE · jornal do campus", "FOTOS DA FORMATURA SOMEM DE ARQUIVO PÚBLICO\n\nEstudantes relatam que registros da turma deixaram de aparecer na consulta. A coordenação diz que se trata de manutenção.\n\nobservação: a manutenção nunca foi anunciada."],
    ],
    [
      ["JANELA DE VIGILÂNCIA · o Olho", "olho aberto: vigia tudo\nolho fechando: intervalo curto\nintervalo medido por: V., durante meses\nvigilância durante o intervalo: nenhuma\n\nobservação: foi nele que as cópias foram guardadas."],
      ["REGISTRO DE CÓPIAS", "cópia 1  entregue a quem lê com atenção\ncópia 2  entregue a quem não pergunta\ncópia 3  guardada onde ninguém olha\n\ndestino das cópias restantes: desconhecido"],
      ["LEMBRETE · V.", "Não escrever nomes. Quem não foi dito não pode ser arrancado de ninguém. O que não deixa rastro não pode ser tirado de mim."],
      ["ANOTAÇÃO · intervalo", "copiar só no intervalo.\nfechar antes que o olho volte a abrir.\n\nnada sai da tela. ninguém precisa se arriscar."],
    ],
    [
      ["DEPOIMENTO · fragmento 2 de 3", "… as fichas mudavam de uma semana para a outra. O nome de cima não era mais o nome de baixo. Ninguém avisava ninguém, e quem perguntava ouvia que estava enganado …"],
      ["DEPOIMENTO · fragmento 3 de 3", "… depois daquilo, comecei a anotar tudo num caderno que não fica em lugar nenhum. Se alguém um dia perguntar, direi que nunca vi nada. Mas o caderno existe …"],
      ["TURNO DA NOITE · ficha de ponto", "função: catalogar\nhorário: depois que o arquivo fecha\nassinatura: ilegível\n\nobservação: nunca registrou atraso. Nunca registrou falta."],
      ["BILHETE · da testemunha para V.", "Anotei tudo, como você pediu. A prova final está guardada onde só olha quem não tem pressa. Não entregue a quem lê o placar."],
      ["RECORTE · classificados", "PRECISA-SE DE CATALOGADOR(A) PARA O TURNO DA NOITE\n\nNão é preciso experiência. É preciso paciência e disposição para trabalhar depois que o prédio esvazia.\n\nobservação: a vaga ficou aberta por mais tempo que o normal."],
    ],
    [
      ["LOG DE ACESSO · placar (trecho)", "01  leitura  sala do Curador\n02  leitura  sala do Curador\n03  leitura  sala do Curador\n\nacessos de fora: nenhum registrado."],
      ["MEMORANDO INTERNO", "para: o Curador\nde: ██████\nassunto: acompanhamento dos investigadores\n\nSugiro reativar a trilha original. Quem a seguir vai passar pelo placar, e o placar é nosso. Basta acompanhar."],
      ["NOTA DE V. · sobre a armadilha", "Eu sabia que ele podia reabrir a trilha. Não tive como impedir sem deixar a trilha morrer. Foi uma aposta, e o erro, se foi, é meu."],
      ["RASCUNHO · mensagem do Curador", "Vocês foram longe demais para continuar sozinhos. Entreguem o que encontraram e eu cuido do resto. É para o bem de todos.\n\nstatus: não enviado."],
    ],
    [
      ["PROTOCOLO ZERO · item 4 (riscado)", "4. apagar quem lembra\n\nstatus: impossível\nmotivo: lembra gente demais"],
      ["LISTA · quem guardou o Olho", "um estudante da noite\numa turma inteira\nsete arquivos\n\nnenhum nome foi apagado por inteiro."],
      ["ATA DE ENCERRAMENTO · caso OLHO-V", "caso: OLHO-V\nsituação: reaberto\nresponsável: todos que leram\n\nassinatura: (à mão)  O Olho"],
      ["BILHETE · para quem chegou ao fim", "Obrigado por ler com atenção. O que foi apagado volta quando alguém lembra. Agora o arquivo é de vocês."],
      ["RECORTE · jornal do campus", "CASO ANTIGO É REABERTO NA SEMANA DE CALOUROS\n\nUm grupo de novos estudantes diz ter encontrado o que faltava. O Curador não quis comentar.\n\nobservação: este recorte ainda não foi publicado."],
    ],
  ];

  // Mais documentos, escritos a partir do LORE.md. Regras: sem números de registro, sem cifras e sem a palavra
  // "testemunha" antes do capítulo 5 (são respostas de enigma), e V. continua desaparecido até a carta final.
  const moreExtras = [
    [
      ["MANIFESTO DE FUNDAÇÃO · O Olho, 2023", "Guardar o que a universidade esquece.\n\n1. Toda foto tem dono, e o dono tem nome.\n2. Toda lembrança entra como foi contada, com as rasuras.\n3. Nada se apaga sem que os dois fundadores saibam.\n4. O arquivo é de quem o lê com atenção.\n\nassinaturas: V. e o Curador"],
      ["REGIMENTO INTERNO · versão original", "tipo: regras de convivência do acervo\nvigência: desde 2023\nguardiões: V. e o Curador\n\nartigo 1  contribuições chegam de qualquer estudante\nartigo 2  nenhuma contribuição é recusada por gosto\nartigo 3  alterações exigem registro e duas assinaturas\nartigo 4  o acervo não depende de sistemas oficiais\n\nobservação: o artigo 3 deixou de ser cumprido."],
      ["RASCUNHO · primeira versão da mensagem", "Se vocês chegaram até aqui, ainda existe esperança.\n\n[riscado] Meu nome é\n\nMeu nome não importa. Pelo menos, não agora.\n\nSe eu desaparecer, continuem a investigação."],
      ["PLAYLIST SEM NOME · registro de criação", "criada por: V.\nnome da playlist: nenhum\ndescrição: código binário\nfinalidade: disfarçar a primeira mensagem\n\nobservação: ninguém desconfia de uma playlist."],
      ["NOTA DE V. · por que a porta é fácil", "O primeiro arquivo é fácil de propósito. Eu precisava de uma porta que qualquer curioso abrisse, porque não sabia quem ia aparecer. Daqui em diante não será assim, e isso também é de propósito."],
      ["COMUNICADO · caso OLHO-V encerrado", "de: o Olho\npara: a comunidade\nassunto: encerramento do caso OLHO-V\n\nInformamos que o caso foi encerrado e que os registros foram corrigidos. Dúvidas devem ser encaminhadas à curadoria.\n\nassinatura: (digitada)  O Olho"],
      ["RECORTE · jornal do campus", "VETERANO DEIXA A UNIVERSIDADE SEM EXPLICAR\n\nEstudante que participava de um coletivo de memória deixou a instituição no meio do semestre. Colegas o descrevem como reservado e atento.\n\nobservação: nenhuma nota posterior."],
    ],
    [
      ["CONVITE · conversa reservada", "de: o Curador\npara: V.\nassunto: alinhamento sobre o acervo\n\nPrezado V., convido você para uma conversa reservada sobre a organização do acervo. Trata-se de uma medida de proteção para todos.\n\nobservação: o convite não menciona gravação."],
      ["TERMO DE GUARDA · minuta", "objeto: demais registros do acervo\nguardião: o Curador\nnatureza: guarda, não arquivo\n\nOs registros listados permanecem como estão, sob guarda do signatário, até nova orientação.\n\nobservação: V. não assinou."],
      ["NOTA DE V. · o tom dele", "Ele nunca grita. Nunca ameaça. Chama de medida de proteção o que é censura. Aprendam a reconhecer o tom antes de aprender a desconfiar do conteúdo."],
      ["RECUSA DE ASSINATURA", "documento: nova versão do registro\nsolicitado por: o Curador\nresposta de V.: não assino\nresposta do Curador: outra pessoa assinará por você\n\nobservação: a assinatura apareceu digitada."],
      ["E-MAIL · V. para si mesmo", "de: V.\npara: V.\nassunto: cópia da gravação\n\nA gravação está salva num lugar que ele não costuma olhar. Se algo acontecer comigo, quem pensa como quem constrói uma página vai achar."],
      ["PEDIDO · ajuste de visibilidade", "de: o Curador\nao: setor de acervo\nassunto: consulta pública\n\nSolicita-se que determinados registros deixem de aparecer na consulta, por motivo de preservação da imagem institucional do Olho.\n\nstatus: executado."],
    ],
    [
      ["COMPARATIVO · quem fez o quê", "item  autoria original  autoria registrada\nmutirão da horta  estudante  o Curador\nbastidores do sarau  estudante  nome apagado\ndepoimento sobre o semestre  estudante  sem autoria\n\nobservação: atribuições trocadas na mesma semana."],
      ["E-MAIL · V. pergunta pela foto", "de: V.\npara: o Curador\nassunto: foto que sumiu\n\nProcurei a foto da formatura que sei ter guardado e ela não existe mais. Você sabe o que aconteceu?"],
      ["E-MAIL · resposta do Curador", "de: o Curador\npara: V.\nassunto: re: foto que sumiu\n\nPrezado V., creio que haja um engano. Esse registro nunca constou do acervo. Fico à disposição.\n\nobservação: o registro constava. V. tem a cópia."],
      ["TABELA · registros revistos pela curadoria", "revisados no semestre: muitos\nmantidos como estavam: poucos\nalterados: a maioria\nmotivo declarado: coerência institucional\n\nobservação: coerência, aqui, quer dizer uma versão só."],
      ["NOTA DE V. · a mentira bem escrita", "Uma mentira bem escrita só tem um ponto fraco: a verdade que ela substituiu. Por isso comecei a copiar tudo, com os erros, as datas desencontradas e o nome de quem fez cada coisa."],
      ["RELATÓRIO · parte da coleção perdida", "ocorrência: perda de parte do acervo\nautoria registrada: V.\nautoria apurada: não confirmada\nprovas apresentadas: assinatura digitada, data posterior\n\nobservação: as provas só aparecem na versão em circulação."],
    ],
    [
      ["REGISTRO DE CÓPIAS · autênticas", "origem: acervo original\ndestino: fora da vista do Olho\ncópias: todas as que ainda existiam\nconferidas por: V. e mais uma pessoa\n\nobservação: nada saiu da tela."],
      ["CONFERÊNCIA DE DATAS · noites", "método: comparar data a data, em duas mãos\nparticipantes: V. e alguém que prefere não ser nomeado\nduração: noites a fio\n\nresultado: as datas só fecham na versão original."],
      ["NOTA DE V. · o intervalo", "Passei meses medindo o intervalo entre o olho abrir e fechar. É curto. Mas é nele que o Olho deixa de vigiar, e é nele que cabe uma cópia."],
      ["REGISTRO DE VIGILÂNCIA · o Olho", "olho aberto  vigilância total\nolho fechando  vigilância parcial\nolho fechado  vigilância nenhuma\n\nobservação: o bastante para copiar um registro."],
      ["BILHETE · nome que não deve ser dito", "Um nome que nunca foi dito não pode ser arrancado de ninguém. Se você desconfiar de quem ajudou, guarde para si. É a única proteção que existe."],
      ["MEMORANDO · colaborador desconhecido", "para: sala do Curador\nassunto: identificação de colaboradores\n\nOs registros de acesso sugerem que V. contou com ajuda. A identidade do colaborador segue desconhecida. Recomenda-se ampliar o acompanhamento.\n\nstatus: sem resultado."],
    ],
    [
      ["NOTA DE V. · como começou", "Éramos dois. Ele guardava cada foto como se pudesse ser a última, e quando alguém dizia que não valia guardar uma lembrança, respondia que nunca se sabe o que vai fazer falta. Eu o admirava."],
      ["ATA DE FUNDAÇÃO · 2023", "local: sala do arquivo\npresentes: V. e o Curador\npauta: criar um acervo de memórias dos estudantes\n\ndecisão: guardar tudo, sem escolher\n\nassinaturas: à mão, as duas"],
      ["RASCUNHO · carta não enviada, de V. ao Curador", "Você começou chamando de curadoria. Depois, de curadoria de um jeito específico. Agora acredita que uma história perfeita vale mais que uma verdadeira. Eu discordo e já disse. Você me ouve com atenção e continua."],
      ["MEMORANDO · critérios de curadoria", "para: equipe do acervo\nde: o Curador\nassunto: o que merece ser lembrado\n\n1. manter o que une.\n2. ajustar o que divide.\n3. retirar o que não contribui para a imagem do Olho.\n\nobservação: nenhum critério menciona a verdade."],
      ["DEPOIMENTO · a pergunta", "… numa noite em que nós dois estávamos cansados demais para mentir, ela me perguntou por que alguém acompanharia, tão de perto, cada passo dessa investigação …"],
      ["FICHA · prova final", "existência: confirmada\nguardada com: o Informante\nentregar a quem lê o placar: não\n\nobservação: V. ainda não entendia o motivo."],
      ["CADERNO · as noites", "noite 1  fichas iguais\nnoite 8  uma ficha mudou\nnoite 15  três fichas mudaram\nnoite 23  decidi procurar V.\n\nobservação: o caderno não fica em lugar nenhum."],
    ],
    [
      ["REGISTRO · reativação da trilha", "ação: QR Code recolocado em circulação\nresponsável: o Curador\nmotivo: atrair quem siga a trilha de V.\nconteúdo alterado: nenhum\n\nobservação: a playlist é legítima. As mensagens também. Ele só reabriu a porta."],
      ["MEMORANDO · perfil dos investigadores ideais", "para: o Curador\nassunto: novos estudantes\n\nperfil desejado\ncuriosos\nsem vínculo com a antiga disputa\ncapazes de avançar sem despertar suspeitas\n\nobservação: farão, sem saber, o trabalho que não conseguimos fazer sozinhos."],
      ["PLACAR · leitura do Curador", "o que o jogador vê: pontos e nomes\no que o Curador vê: quem avançou, quando e com quê\nfrequência de leitura: contínua\n\nobservação: o placar nunca foi apenas uma contagem."],
      ["NOTA DE V. · quem recebe todas as provas", "Quem recebe todas as provas decide sozinho o que elas dizem. Foi exatamente isso que deu errado desde o começo. Não entreguem."],
      ["COMUNICADO · semana de calouros", "de: o Olho\npara: novos estudantes\nassunto: boas-vindas\n\nSejam bem-vindos. O Olho acompanha com interesse a chegada de vocês.\n\nobservação: acompanha, no sentido literal."],
      ["REGISTRO · busca pelo Informante", "alvo: identidade do Informante\nstatus: não identificado\ntentativas: todas sem resultado\nprova final: não localizada\n\nobservação: agora depende dos investigadores."],
    ],
    [
      ["PROTOCOLO ZERO · plano completo", "fase 1  consolidar a versão oficial\nfase 2  localizar as provas que faltam\nfase 3  eliminar as últimas evidências sob controle do Olho\n\nprazo: o encerramento da semana de calouros\ncondição: um único guardião"],
      ["QUADRO · provas verdadeiras e fabricadas", "VERDADEIRAS\nregistro original, assinado à mão\ngravação feita por V.\ncópias autênticas guardadas\nmensagens de V.\n\nFABRICADAS\nassinatura digitada atribuída a V.\ndata posterior ao fato\nrelatório de sabotagem\ncomunicado de encerramento"],
      ["NOTA DE V. · por que sete", "Dividi em sete para que ninguém segurasse tudo. O Curador quis reunir as partes para segurar sozinho. A diferença entre nós nunca foi inteligência. Foi o que cada um achava que uma verdade era."],
      ["RASCUNHO · como divulgar sem expor", "1. mostrar o registro original ao lado do adulterado.\n2. mostrar a gravação.\n3. não citar o Informante.\n4. entregar a verdade a muitas pessoas, não a uma.\n\nobservação: entregar tudo ao Curador não resolve."],
      ["MEMORANDO · o Curador sabe", "para: o Curador\nassunto: provas restantes\n\nA prova final não foi localizada. O colaborador não foi identificado. O prazo se encerra com a semana.\n\nstatus: urgente."],
      ["BILHETE · para quem for guardar", "Não guardem num lugar só. Contem a quem confiam. Uma verdade em muitas cabeças é difícil de reescrever."],
    ],
  ];

  // Cada tipo de documento tem a sua aparência de papel (ver estilo.css, ".documento.v-*").
  function documentKind(heading) {
    if (/^(BILHETE|NOTA DE|LEMBRETE|RASCUNHO)/i.test(heading)) return "bilhete";
    if (/^(RECORTE|AVISO)/i.test(heading)) return "recorte";
    if (/^(E-MAIL|MEMORANDO|OF\u00cdCIO|COMUNICADO|CONVITE|PEDIDO)/i.test(heading)) return "oficio";
    if (/^(TRANSCRI|TRECHO|DEPOIMENTO)/i.test(heading)) return "transcricao";
    return "ficha";
  }
  const stampHeads = {
    ficha: "O OLHO \u00b7 ARQUIVO INTERNO DE REGISTROS",
    oficio: "O OLHO \u00b7 CORRESPOND\u00caNCIA",
    transcricao: "O OLHO \u00b7 TRANSCRI\u00c7\u00c3O",
    bilhete: "",
    recorte: "JORNAL DO CAMPUS \u00b7 RECORTE",
    chave: "DOCUMENTO-CHAVE \u00b7 ORIGINAL",
  };
  const stampTexts = {
    ficha: ["ARQUIVADO", "REVISTO", "C\u00d3PIA \u00daNICA", "N\u00c3O CIRCULAR"],
    oficio: ["RECEBIDO", "CONFIDENCIAL", "SEM RESPOSTA"],
    transcricao: ["CONFERIDO", "TRECHO", "N\u00c3O OFICIAL"],
  };
  function hashOf(text) {
    let total = 0;
    for (const letter of text) total = (total * 31 + letter.charCodeAt(0)) >>> 0;
    return total;
  }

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
    section.style.setProperty("--c", String(number - 1));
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

    // Fita cassete deixada por V. (só em alguns capítulos): toca aqui e pode ser baixada.
    if (data.fita) {
      const fita = document.createElement("div");
      fita.className = "fita";
      const audio = new Audio();
      audio.preload = "none";
      audio.src = "/acervos/" + number + "/" + data.fita.arquivo;

      const cassete = document.createElement("button");
      cassete.type = "button";
      cassete.className = "cassete";
      cassete.setAttribute("aria-label", "tocar a fita");
      cassete.innerHTML =
        '<svg viewBox="0 0 320 200" aria-hidden="true">' +
        '<rect class="k-corpo" x="4" y="4" width="312" height="192" rx="14"/>' +
        '<circle class="k-parafuso" cx="20" cy="20" r="4"/><circle class="k-parafuso" cx="300" cy="20" r="4"/>' +
        '<circle class="k-parafuso" cx="20" cy="180" r="4"/><circle class="k-parafuso" cx="300" cy="180" r="4"/>' +
        '<rect class="k-etiqueta" x="30" y="18" width="260" height="112" rx="6"/>' +
        '<line class="k-linha" x1="44" y1="44" x2="276" y2="44"/>' +
        '<text class="k-titulo" x="160" y="38" text-anchor="middle"></text>' +
        '<text class="k-lado" x="276" y="38" text-anchor="end">B</text>' +
        '<rect class="k-janela" x="72" y="62" width="176" height="52" rx="26"/>' +
        '<g transform="translate(112 88)"><g class="k-rolo"><circle r="20"/><path d="M0-20V-9M17.3 10L7.8 4.5M-17.3 10L-7.8 4.5"/><circle class="k-miolo" r="7"/></g></g>' +
        '<g transform="translate(208 88)"><g class="k-rolo"><circle r="20"/><path d="M0-20V-9M17.3 10L7.8 4.5M-17.3 10L-7.8 4.5"/><circle class="k-miolo" r="7"/></g></g>' +
        '<text class="k-mao" x="160" y="124" text-anchor="middle"></text>' +
        '<path class="k-base" d="M70 196L84 152H236L250 196"/>' +
        '<circle class="k-furo" cx="110" cy="176" r="6"/><circle class="k-furo" cx="210" cy="176" r="6"/>' +
        '</svg>';
      cassete.querySelector(".k-titulo").textContent = data.fita.titulo;
      cassete.querySelector(".k-mao").textContent = data.fita.etiqueta || "";

      const painel = document.createElement("div");
      painel.className = "fita-painel";
      const botao = document.createElement("span");
      botao.className = "fita-botao";
      botao.textContent = "▶ play";
      const contador = document.createElement("span");
      contador.className = "fita-contador";
      contador.textContent = "000";
      const baixar = document.createElement("a");
      baixar.href = audio.src;
      baixar.download = data.fita.arquivo;
      baixar.textContent = "⤓ baixar a fita";
      painel.append(botao, contador, baixar);

      const nota = document.createElement("p");
      nota.className = "meta";
      nota.textContent = data.fita.nota;

      const alternar = () => { if (audio.paused) audio.play().catch(() => {}); else audio.pause(); };
      cassete.addEventListener("click", alternar);
      botao.addEventListener("click", alternar);
      audio.addEventListener("play", () => {
        fita.classList.add("tocando"); botao.textContent = "❚❚ pause"; cassete.setAttribute("aria-label", "pausar a fita");
        // avisa o miniplayer para pausar
        document.dispatchEvent(new CustomEvent("arquivo7-outro-som"));
      });
      audio.addEventListener("pause", () => { fita.classList.remove("tocando"); botao.textContent = "▶ play"; cassete.setAttribute("aria-label", "tocar a fita"); });
      audio.addEventListener("ended", () => { audio.currentTime = 0; });
      audio.addEventListener("timeupdate", () => { contador.textContent = String(Math.floor(audio.currentTime)).padStart(3, "0"); });

      fita.append(cassete, painel, nota);
      section.append(fita);
    }

    const allDocs = [...data.docs, ...(extras[number - 1] || []), ...(moreExtras[number - 1] || [])];
    const dica = document.createElement("p");
    dica.className = "meta docs-dica";
    dica.textContent = allDocs.length + " documentos · toque num papel para abrir";
    const lista = document.createElement("div");
    lista.className = "docs-lista";
    section.append(dica, lista);

    for (const [heading, body, pdf] of allDocs) {
      const doc = document.createElement("div");
      const kind = pdf ? "chave" : documentKind(heading);
      doc.className = "documento v-" + kind + (pdf ? " aberto" : "");
      doc.addEventListener("animationend", (event) => {
        if (event.target === doc && event.animationName === "subir") doc.classList.remove("entra");
      });
      entrar(doc, lista.children.length);
      const timbre = document.createElement("div");
      timbre.className = "documento-timbre";
      timbre.textContent = stampHeads[kind];
      const label = document.createElement("strong");
      label.textContent = heading;
      const text = document.createElement("div");
      text.className = "documento-corpo";
      for (const line of body.split("\n")) {
        const row = document.createElement("p");
        const match = /^([^:]{1,24}):\s*(.*)$/.exec(line);
        if (!line.trim()) {
          row.className = "documento-espaco";
        } else if (match) {
          const campo = document.createElement("span");
          campo.className = "documento-campo";
          campo.textContent = match[1];
          const valor = document.createElement("span");
          valor.className = "documento-valor";
          valor.textContent = match[2];
          row.append(campo, valor);
          if (/^assinatura$/i.test(match[1])) row.classList.add("documento-assinatura");
        } else {
          row.textContent = line;
        }
        text.append(row);
      }
      if (!pdf) {
        // Fechado: só uma etiqueta com o tipo e o título. Tocar abre o papel; "fechar" volta à etiqueta.
        const [tipo, ...resto] = heading.split(" · ");
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "documento-abrir";
        toggle.setAttribute("aria-expanded", "false");
        const tipoLinha = document.createElement("span");
        tipoLinha.className = "documento-abrir-tipo";
        const semSeparador = resto.length === 0;
        tipoLinha.textContent = semSeparador ? "documento" : tipo;
        const tituloLinha = document.createElement("span");
        tituloLinha.className = "documento-abrir-titulo";
        tituloLinha.textContent = semSeparador ? tipo : resto.join(" · ");
        const fechar = document.createElement("span");
        fechar.className = "documento-abrir-fechar";
        fechar.textContent = "fechar ×";
        toggle.append(tipoLinha, tituloLinha, fechar);
        toggle.addEventListener("click", () => {
          const open = doc.classList.toggle("aberto");
          toggle.setAttribute("aria-expanded", String(open));
          if (!open) doc.scrollIntoView({ block: "nearest" });
        });
        doc.append(toggle);
      }
      doc.append(timbre, label, text);
      if (stampTexts[kind]) {
        const seal = document.createElement("span");
        seal.className = "documento-carimbo";
        seal.textContent = stampTexts[kind][hashOf(heading) % stampTexts[kind].length];
        doc.append(seal);
      }
      if (pdf) {
        const link = document.createElement("a");
        link.href = pdf;
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = "abrir o documento original (PDF)";
        doc.append(link);
      }
      lista.append(doc);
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
    if (opened > 0) container.before(filterBar());
  }

  // Faz o papel "subir" suavemente (atraso escalonado pela posição). Ver @keyframes subir em estilo.css.
  function entrar(doc, position) {
    doc.style.setProperty("--i", String(Math.min(position, 12)));
    doc.classList.remove("entra");
    void doc.offsetWidth;
    doc.classList.add("entra");
  }

  // Filtro por tipo de papel: mostra só um tipo de documento de cada vez.
  function filterBar() {
    const types = [["todos", "todos"], ["ficha", "fichas"], ["oficio", "e-mails e ofícios"], ["transcricao", "transcrições"], ["bilhete", "bilhetes"], ["recorte", "recortes"]];
    const bar = document.createElement("div");
    bar.className = "filtro-docs";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Filtrar documentos por tipo");
    for (const [kind, label] of types) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-pressed", kind === "todos" ? "true" : "false");
      button.addEventListener("click", () => {
        for (const other of bar.children) other.setAttribute("aria-pressed", other === button ? "true" : "false");
        let shown = 0;
        for (const doc of container.querySelectorAll(".documento")) {
          const own = [...doc.classList].find((name) => name.startsWith("v-"));
          doc.hidden = kind !== "todos" && own !== "v-" + kind && own !== "v-chave";
          if (!doc.hidden) {
            entrar(doc, shown);
            shown += 1;
          }
        }
      });
      bar.append(button);
    }
    return bar;
  }

  start();
})();
