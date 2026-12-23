"""Fotografa os bonecos parados (`#still`) no Chrome e grava `public/avatars/static/boneco-*.webp` em 384x384.

Uso: python scripts/avatares-bonecos/estaticos.py [prancha.png]
Precisa de Pillow e do Chrome (ou Edge). Com um caminho extra, grava tambem a prancha de conferencia.
"""
import json
import math
import os
import pathlib
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

RAIZ = pathlib.Path(__file__).resolve().parents[2]
AVATARES = RAIZ / "public" / "avatars"
LADO, COLUNAS = 384, 5
NAVEGADORES = [
    os.environ.get("CHROME", ""),
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "/usr/bin/google-chrome",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
]
chrome = next(c for c in NAVEGADORES if c and os.path.exists(c))

arquivos = sorted(AVATARES.glob("boneco-*.svg"))
destino = AVATARES / "static"
destino.mkdir(exist_ok=True)
for velho in destino.glob("boneco-*.webp"):
    velho.unlink()


def fotografa(lote):
    """Um Chrome por folha de ate 20 bonecos; devolve [(arquivo, imagem)]."""
    linhas = math.ceil(len(lote) / COLUNAS)
    tamanho = (LADO * COLUNAS, LADO * linhas)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        tmp = pathlib.Path(tmp)
        imagens = "".join(f'<img src="{a.as_uri()}#still">' for a in lote)
        pagina = tmp / "folha.html"
        pagina.write_text(
            f"<style>body{{margin:0;width:{tamanho[0]}px;font-size:0}}img{{width:{LADO}px;height:{LADO}px}}</style>{imagens}",
            encoding="utf-8",
        )
        foto = tmp / "folha.png"
        subprocess.run(
            [chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--default-background-color=00000000",
             f"--user-data-dir={tmp / 'perfil'}", f"--window-size={tamanho[0]},{tamanho[1]}",
             f"--screenshot={foto}", pagina.as_uri()],
            check=True, timeout=60, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        folha = Image.open(foto).convert("RGBA")
    assert folha.size == tamanho, folha.size
    saida = []
    for i, a in enumerate(lote):
        x, y = i % COLUNAS * LADO, i // COLUNAS * LADO
        corte = folha.crop((x, y, x + LADO, y + LADO))
        assert corte.getextrema()[3][1] == 255, f"imagem vazia: {a.name}"
        corte.save(destino / f"{a.stem}.webp", "WEBP", quality=84, method=4)
        saida.append((a, corte))
    return saida


lotes = [arquivos[i:i + 20] for i in range(0, len(arquivos), 20)]
with ThreadPoolExecutor(3) as fila:
    prontos = dict(par for lote in fila.map(fotografa, lotes) for par in lote)
pesos = [(destino / f"{a.stem}.webp").stat().st_size for a in arquivos]
print(f"{len(pesos)} WebP, media {sum(pesos) // len(pesos) // 1024} KB, maior {max(pesos) // 1024} KB")

if len(sys.argv) > 1:
    # na ordem da galeria, uma faixa por aba
    grupos = {}
    for linha in json.loads((RAIZ / "src/utils/avatarIllustrations.json").read_text(encoding="utf-8")):
        if linha["id"].startswith("boneco-"):
            grupos.setdefault(linha["category"], []).append(linha["id"])
    quadro, colunas, faixa = 190, 10, 30
    altura = sum(math.ceil(len(g) / colunas) * quadro + faixa for g in grupos.values())
    prancha = Image.new("RGB", (quadro * colunas, altura), "#0a0b1e")
    y = 0
    for ids in grupos.values():
        for i, nome in enumerate(ids):
            im = prontos[AVATARES / f"{nome}.svg"].resize((quadro - 10, quadro - 10), Image.LANCZOS)
            prancha.paste(im, (i % colunas * quadro + 5, y + i // colunas * quadro + 5), im)
        y += math.ceil(len(ids) / colunas) * quadro + faixa
    prancha.quantize(96, dither=Image.Dither.NONE).save(sys.argv[1], optimize=True)
