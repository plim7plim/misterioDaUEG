"""Escreve uma palavra no espectrograma de uma musica.

Uso:
    python esconder_no_espectrograma.py entrada.mp3 saida.mp3 --palavra EFEMERO --inicio 88 --duracao 12

Precisa de ffmpeg no PATH e de: pip install numpy scipy pillow
A palavra fica entre --fmin e --fmax (Hz). Na faixa 11-15 kHz ela quase nao se ouve,
mas aparece nitida no Audacity (Spectrogram) ou no Sonic Visualiser.
"""
import argparse
import os
import subprocess
import tempfile

import numpy as np
import scipy.io.wavfile as wavfile
from PIL import Image, ImageDraw, ImageFont

FONTES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
]


def desenhar_palavra(palavra, altura):
    fonte = next((ImageFont.truetype(f, altura) for f in FONTES if os.path.exists(f)), ImageFont.load_default())
    caixa = fonte.getbbox(palavra)
    largura = caixa[2] - caixa[0] + altura // 2
    img = Image.new("L", (largura, altura + altura // 3), 0)
    ImageDraw.Draw(img).text((altura // 4 - caixa[0], -caixa[1] + altura // 6), palavra, fill=255, font=fonte)
    return np.asarray(img, dtype=float) / 255.0  # linha 0 = topo = frequencia mais alta


def sintetizar(imagem, sr, duracao, fmin, fmax):
    linhas, colunas = imagem.shape
    n = int(duracao * sr)
    t = np.arange(n) / sr
    freqs = np.linspace(fmax, fmin, linhas)
    pos = np.linspace(0, colunas - 1, n)
    rng = np.random.default_rng(7)
    sinal = np.zeros(n)
    for i, f in enumerate(freqs):
        env = np.interp(pos, np.arange(colunas), imagem[i])
        if env.max() == 0:
            continue
        sinal += env * np.sin(2 * np.pi * f * t + rng.uniform(0, 2 * np.pi))
    # rampa de 200 ms nas pontas para nao estalar
    r = int(0.2 * sr)
    rampa = np.ones(n)
    rampa[:r] = np.linspace(0, 1, r)
    rampa[-r:] = np.linspace(1, 0, r)
    return sinal * rampa / linhas


def main():
    p = argparse.ArgumentParser()
    p.add_argument("entrada")
    p.add_argument("saida")
    p.add_argument("--palavra", default="EFEMERO")
    p.add_argument("--inicio", type=float, default=88.0, help="segundo em que a palavra comeca")
    p.add_argument("--duracao", type=float, default=12.0, help="quantos segundos a palavra ocupa")
    p.add_argument("--fmin", type=float, default=11500)
    p.add_argument("--fmax", type=float, default=15000)
    p.add_argument("--ganho", type=float, default=0.5, help="volume da palavra (0.3 a 1.0)")
    a = p.parse_args()

    with tempfile.TemporaryDirectory() as tmp:
        wav_in = os.path.join(tmp, "in.wav")
        wav_out = os.path.join(tmp, "out.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.entrada, "-map", "0:a", "-ar", "44100", wav_in], check=True)
        sr, x = wavfile.read(wav_in)
        x = x.astype(float) / 32768.0
        if x.ndim == 1:
            x = x[:, None]

        imagem = desenhar_palavra(a.palavra, 60)
        marca = sintetizar(imagem, sr, a.duracao, a.fmin, a.fmax) * a.ganho
        ini = int(a.inicio * sr)
        fim = min(ini + len(marca), len(x))
        x[ini:fim] += marca[: fim - ini, None]

        pico = np.abs(x).max()
        if pico > 0.999:
            x *= 0.999 / pico
        wavfile.write(wav_out, sr, (x * 32767).astype(np.int16))

        # mantem a capa e as tags do original
        subprocess.run([
            "ffmpeg", "-v", "error", "-y", "-i", wav_out, "-i", a.entrada,
            "-map", "0:a", "-map", "1:v?", "-map_metadata", "1",
            "-c:a", "libmp3lame", "-b:a", "320k", "-c:v", "copy", "-id3v2_version", "3", a.saida,
        ], check=True)
    print(f"ok: '{a.palavra}' em {a.inicio:.0f}s-{a.inicio + a.duracao:.0f}s, {a.fmin:.0f}-{a.fmax:.0f} Hz -> {a.saida}")


if __name__ == "__main__":
    main()
