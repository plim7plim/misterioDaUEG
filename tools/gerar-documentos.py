"""Gera os dois PDFs do registro 25-0211 (versão original e versão em circulação).

Uso: python tools/gerar-documentos.py
Saída: original/registro-25-0211-original.pdf e acervos/2/registro-25-0211-em-circulacao.pdf
Requer: reportlab. Fontes: Courier New e Ink Free do Windows.
"""
import math
import os
import random
from reportlab.lib.colors import Color, HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = "C:/Windows/Fonts/"
pdfmetrics.registerFont(TTFont("Maquina", FONTS + "cour.ttf"))
pdfmetrics.registerFont(TTFont("MaquinaNegrito", FONTS + "courbd.ttf"))
pdfmetrics.registerFont(TTFont("Mao", FONTS + "Inkfree.ttf"))

W, H = A4
PAPEL = HexColor("#eee6d0")
TINTA = HexColor("#1b1a17")
CINZA = HexColor("#6b665a")
VERMELHO = HexColor("#a3201f")
AZUL = HexColor("#1d2f7a")


def papel(c, semente):
    rnd = random.Random(semente)
    c.setFillColor(PAPEL)
    c.rect(0, 0, W, H, stroke=0, fill=1)
    # envelhecimento: manchas leves e bordas escurecidas
    for _ in range(260):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H)
        r = rnd.uniform(0.4, 2.2)
        c.setFillColor(Color(0.35, 0.28, 0.15, alpha=rnd.uniform(0.03, 0.12)))
        c.circle(x, y, r, stroke=0, fill=1)
    for i in range(26):
        a = 0.055 * (1 - i / 26)
        c.setFillColor(Color(0.3, 0.2, 0.08, alpha=a))
        c.rect(0, i * 1.6, W, 1.6, stroke=0, fill=1)
        c.rect(0, H - (i + 1) * 1.6, W, 1.6, stroke=0, fill=1)
        c.rect(i * 1.6, 0, 1.6, H, stroke=0, fill=1)
        c.rect(W - (i + 1) * 1.6, 0, 1.6, H, stroke=0, fill=1)
    # furos de pasta
    for y in (H * 0.30, H * 0.70):
        c.setFillColor(HexColor("#2a2824"))
        c.circle(20, y, 7, stroke=0, fill=1)
        c.setStrokeColor(HexColor("#b9b09a"))
        c.setLineWidth(1)
        c.circle(20, y, 7, stroke=1, fill=0)


def olho(c, cx, cy, escala=1.0, cor=TINTA):
    c.saveState()
    c.translate(cx, cy)
    c.scale(escala, escala)
    c.setStrokeColor(cor)
    c.setFillColor(cor)
    c.setLineWidth(1.6)
    p = c.beginPath()
    p.moveTo(-26, 0)
    p.curveTo(-14, 16, 14, 16, 26, 0)
    p.curveTo(14, -16, -14, -16, -26, 0)
    c.drawPath(p, stroke=1, fill=0)
    c.circle(0, 0, 8.5, stroke=1, fill=0)
    c.circle(0, 0, 3.6, stroke=0, fill=1)
    for i in range(-3, 4):
        a = math.radians(90 + i * 17)
        x1, y1 = 17 * math.cos(a) * 1.1, 11 * math.sin(a) + 3
        x2, y2 = 25 * math.cos(a) * 1.2, 22 * math.sin(a) + 5
        c.setLineWidth(1.1)
        c.line(x1, y1, x2, y2)
    c.restoreState()


def campo(c, x, y, rotulo, valor, largura, fonte="Maquina", cor=TINTA, tam=11):
    c.setFont("MaquinaNegrito", 7.5)
    c.setFillColor(CINZA)
    c.drawString(x, y + 13, rotulo.upper())
    c.setFont(fonte, tam)
    c.setFillColor(cor)
    c.drawString(x + 2, y, valor)
    c.setStrokeColor(HexColor("#8c8573"))
    c.setLineWidth(0.6)
    c.line(x, y - 4, x + largura, y - 4)


def carimbo(c, x, y, texto, angulo, cor=VERMELHO, tam=17):
    c.saveState()
    c.translate(x, y)
    c.rotate(angulo)
    largura = pdfmetrics.stringWidth(texto, "MaquinaNegrito", tam) + 18
    c.setStrokeColor(cor)
    c.setFillColor(cor)
    c.setStrokeAlpha(0.78)
    c.setFillAlpha(0.78)
    c.setLineWidth(2.6)
    c.roundRect(0, -7, largura, tam + 12, 3, stroke=1, fill=0)
    c.setLineWidth(0.8)
    c.roundRect(3, -4, largura - 6, tam + 6, 2, stroke=1, fill=0)
    c.setFont("MaquinaNegrito", tam)
    c.drawString(9, 1, texto)
    c.restoreState()


def paragrafo(c, x, y, texto, largura, fonte="Maquina", tam=10.5, entre=14.5, cor=TINTA):
    c.setFont(fonte, tam)
    c.setFillColor(cor)
    for linha in simpleSplit(texto, fonte, tam, largura):
        c.drawString(x, y, linha)
        y -= entre
    return y


ITENS = [
    ("F-0113", "Foto: formatura da turma 23.2", "contribuição de estudante"),
    ("F-0114", "Foto: bastidores do sarau", "contribuição de estudante"),
    ("F-0131", "Foto: mutirão da horta", "contribuição de estudante"),
    ("F-0152", "Foto: calourada, roda de violão", "contribuição de estudante"),
    ("D-0021", "Depoimento: \"Como foi chegar aqui\"", "contribuição de estudante"),
    ("D-0022", "Depoimento: \"O semestre que quase parei\"", "contribuição de estudante"),
    ("D-0030", "Depoimento: \"Quem apagou a lista?\"", "contribuição de estudante"),
]


def documento(caminho, d):
    c = canvas.Canvas(caminho, pagesize=A4)
    c.setTitle(d["titulo"])
    c.setAuthor("O Olho (documento fictício do jogo Arquivo 7 | UEG)")
    c.setSubject("Registro 25-0211")
    c.setCreator("O Olho")
    if d.get("palavras_chave"):
        c.setKeywords(d["palavras_chave"])
    papel(c, d["semente"])

    esq, dire = 56, W - 48

    # cabeçalho
    olho(c, esq + 28, H - 62, 1.15)
    c.setFillColor(TINTA)
    c.setFont("MaquinaNegrito", 22)
    c.drawString(esq + 70, H - 60, "O  O L H O")
    c.setFont("Maquina", 8.5)
    c.setFillColor(CINZA)
    c.drawString(esq + 71, H - 74, "arquivo interno de registros · desde 2023")
    c.setStrokeColor(TINTA)
    c.setLineWidth(1.4)
    c.rect(dire - 120, H - 82, 120, 40, stroke=1, fill=0)
    c.setFont("Maquina", 7.5)
    c.setFillColor(CINZA)
    c.drawString(dire - 112, H - 54, "REGISTRO Nº")
    c.setFont("MaquinaNegrito", 17)
    c.setFillColor(TINTA)
    c.drawString(dire - 112, H - 74, "25-0211")
    c.setLineWidth(2.2)
    c.line(esq, H - 96, dire, H - 96)
    c.setLineWidth(0.6)
    c.line(esq, H - 100, dire, H - 100)

    # faixa de classificação
    c.setFillColor(TINTA)
    c.rect(esq, H - 126, dire - esq, 18, stroke=0, fill=1)
    c.setFillColor(PAPEL)
    c.setFont("MaquinaNegrito", 9.5)
    c.drawCentredString((esq + dire) / 2, H - 120, d["faixa"])

    # título
    c.setFillColor(TINTA)
    c.setFont("MaquinaNegrito", 14)
    c.drawString(esq, H - 158, "REMOÇÃO DE CONTRIBUIÇÕES DO ACERVO")
    c.setFont("Maquina", 9.5)
    c.setFillColor(CINZA)
    c.drawString(esq, H - 172, "Formulário padrão do Olho · via " + d["via"])

    # campos
    y = H - 212
    campo(c, esq, y, "Data do registro", d["data"], 150, "MaquinaNegrito", d["cor_data"], 13)
    campo(c, esq + 175, y, "Horário", d["hora"], 90)
    campo(c, esq + 290, y, "Local", "sala do arquivo", dire - esq - 290)
    y -= 38
    campo(c, esq, y, "Responsável pela remoção", d["responsavel"], 250, "MaquinaNegrito")
    campo(c, esq + 275, y, "Autorizado por", d["autorizado"], dire - esq - 275)
    y -= 38
    campo(c, esq, y, "Motivo registrado", d["motivo"], dire - esq)
    y -= 30

    # justificativa
    c.setFont("MaquinaNegrito", 9)
    c.setFillColor(CINZA)
    c.drawString(esq, y, "JUSTIFICATIVA")
    y = paragrafo(c, esq, y - 16, d["justificativa"], dire - esq)
    y -= 6

    # itens removidos
    c.setFont("MaquinaNegrito", 9)
    c.setFillColor(CINZA)
    c.drawString(esq, y - 4, "ITENS REMOVIDOS (14 no total; os 7 primeiros listados)")
    y -= 14
    c.setFillColor(HexColor("#d9d0b6"))
    c.rect(esq, y - 14, dire - esq, 16, stroke=0, fill=1)
    c.setFillColor(TINTA)
    c.setFont("MaquinaNegrito", 8.5)
    c.drawString(esq + 6, y - 9, "CÓD.")
    c.drawString(esq + 66, y - 9, "DESCRIÇÃO")
    c.drawString(dire - 150, y - 9, "ORIGEM")
    y -= 14
    c.setStrokeColor(HexColor("#a39b86"))
    c.setLineWidth(0.5)
    for cod, desc, orig in ITENS:
        y -= 15
        c.setFont("Maquina", 9)
        c.setFillColor(TINTA)
        c.drawString(esq + 6, y + 3, cod)
        c.drawString(esq + 66, y + 3, desc)
        c.setFillColor(CINZA)
        c.setFont("Maquina", 8)
        c.drawString(dire - 150, y + 3, "estudante")
        c.line(esq, y - 3, dire, y - 3)
    y -= 15
    c.setFont("Maquina", 8.5)
    c.setFillColor(CINZA)
    c.drawString(esq + 6, y + 3, "… demais 7 itens: ver anexo (não anexado).")

    # assinaturas
    ya = 178
    c.setStrokeColor(TINTA)
    c.setLineWidth(0.8)
    c.line(esq, ya, esq + 215, ya)
    c.line(esq + 260, ya, dire, ya)
    c.setFont("Maquina", 8)
    c.setFillColor(CINZA)
    c.drawString(esq, ya - 11, "Responsável")
    c.drawString(esq + 260, ya - 11, "Conferência")
    c.setFont("Maquina", 9)
    c.drawString(esq + 262, ya + 5, "(sem conferência registrada)")
    d["assinar"](c, esq + 6, ya + 6)

    # carimbo e anotações
    carimbo(c, dire - 190, 232, d["carimbo"], 6, d["cor_carimbo"])
    d["extras"](c, esq, dire)
    if d.get("palavras_chave"):
        codigo_arquivo_morto(c, esq, dire)

    # rodapé
    c.setStrokeColor(HexColor("#8c8573"))
    c.setLineWidth(0.5)
    c.line(esq, 82, dire, 82)
    c.setFont("Maquina", 7.5)
    c.setFillColor(CINZA)
    c.drawString(esq, 70, d["rodape"])
    c.drawRightString(dire, 70, "página 1 de 1")
    c.drawString(esq, 58, "Documento fictício criado para o jogo Arquivo 7 | UEG. Não representa pessoas ou registros reais.")
    c.showPage()
    c.save()


def assinatura_original(c, x, y):
    c.saveState()
    c.setFont("Mao", 25)
    c.setFillColor(HexColor("#16225c"))
    c.translate(x, y)
    c.rotate(3)
    c.drawString(0, 0, "o Curador")
    c.setStrokeColor(HexColor("#16225c"))
    c.setLineWidth(1.1)
    p = c.beginPath()
    p.moveTo(0, -3)
    p.curveTo(40, -9, 90, -1, 150, -6)
    c.drawPath(p, stroke=1, fill=0)
    c.restoreState()


def extras_original(c, esq, dire):
    # anotação à margem, num espaço livre abaixo da tabela
    c.saveState()
    c.translate(esq + 14, 252)
    c.rotate(-3)
    c.setFillColor(AZUL)
    c.setFont("Mao", 15)
    c.drawString(0, 0, "a data da versão que circula")
    c.drawString(0, -17, "foi trocada. compare as duas.")
    c.setStrokeColor(AZUL)
    c.setLineWidth(1.3)
    c.circle(-9, 5, 6, stroke=1, fill=0)
    c.restoreState()
    # seta pela margem esquerda até a data
    topo = H - 208
    c.setStrokeColor(AZUL)
    c.setLineWidth(1.3)
    p = c.beginPath()
    p.moveTo(esq + 2, 262)
    p.curveTo(esq - 30, 300, esq - 30, topo - 120, esq - 6, topo)
    c.drawPath(p, stroke=1, fill=0)
    c.line(esq - 6, topo, esq - 7, topo - 10)
    c.line(esq - 6, topo, esq - 15, topo - 6)


def codigo_arquivo_morto(c, esq, dire):
    # a palavra cifrada fica visível no documento, para quem a procurar
    c.setFillColor(CINZA)
    c.setFont("MaquinaNegrito", 7.5)
    c.drawString(esq, 124, "CÓDIGO DO ARQUIVO MORTO")
    c.setFillColor(TINTA)
    c.setFont("MaquinaNegrito", 15)
    c.drawString(esq, 106, "A L Z A L T B U O H")
    c.setStrokeColor(HexColor("#8c8573"))
    c.setLineWidth(0.6)
    c.line(esq, 100, esq + 190, 100)


def assinatura_circulacao(c, x, y):
    c.setFont("Maquina", 15)
    c.setFillColor(HexColor("#333333"))
    c.drawString(x, y + 3, "V.")
    c.setFont("Maquina", 7)
    c.setFillColor(CINZA)
    c.drawString(x + 40, y + 5, "[assinatura digitada]")


def extras_circulacao(c, esq, dire):
    c.setFont("Maquina", 8.5)
    c.setFillColor(CINZA)
    c.drawString(esq, 150, "revisado por: o Curador  ·  motivo da revisão: medida de proteção")
    carimbo(c, esq + 30, 244, "VERSÃO REVISTA", -3, HexColor("#555555"), 13)


ORIGINAL = dict(
    titulo="Registro 25-0211 · cópia original",
    palavras_chave="alzaltbuoh",
    semente=11,
    faixa="CÓPIA ORIGINAL  ·  NÃO CIRCULOU  ·  ARQUIVO MORTO",
    via="1 (original)",
    data="11 / 02 / 2025",
    cor_data=TINTA,
    hora="23:48",
    responsavel="o Curador",
    autorizado="o próprio responsável",
    motivo="\"inadequado para a imagem do Olho\"",
    justificativa=("Contribuições de estudantes foram retiradas do acervo por decisão do responsável, "
                   "sem consulta aos autores nem à outra fundadora do Olho. Nenhuma das peças violava as regras "
                   "do acervo. A retirada foi feita fora do horário de uso e não foi comunicada."),
    carimbo="ARQUIVO MORTO",
    cor_carimbo=VERMELHO,
    rodape="cópia 1 de 1 · não reproduzir · guardar fora do acervo",
    assinar=assinatura_original,
    extras=extras_original,
)

CIRCULACAO = dict(
    titulo="Registro 25-0211 · versão em circulação",
    semente=29,
    faixa="VERSÃO EM CIRCULAÇÃO  ·  REVISTA ANTES DE DIVULGAR",
    via="2 (revista)",
    data="11 / 03 / 2025",
    cor_data=TINTA,
    hora="02:14",
    responsavel="V.",
    autorizado="o Curador (medida de proteção)",
    motivo="\"sabotagem da coleção\"",
    justificativa=("Contribuições de estudantes foram retiradas do acervo de forma deliberada, causando perda "
                   "de material. A responsabilidade pelo ato foi atribuída ao responsável identificado neste "
                   "registro, que não apresentou justificativa. Caso encerrado."),
    carimbo="CASO ENCERRADO",
    cor_carimbo=VERMELHO,
    rodape="via 2 de 2 · circular com cautela",
    assinar=assinatura_circulacao,
    extras=extras_circulacao,
)

if __name__ == "__main__":
    os.makedirs(os.path.join(RAIZ, "original"), exist_ok=True)
    documento(os.path.join(RAIZ, "original", "registro-25-0211-original.pdf"), ORIGINAL)
    documento(os.path.join(RAIZ, "acervos", "2", "registro-25-0211-em-circulacao.pdf"), CIRCULACAO)
    print("ok")
