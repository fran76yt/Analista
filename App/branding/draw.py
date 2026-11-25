"""
Dibujo del icono: tres barras doradas que suben (el informe) y una lupa con
cristal arcano encima (el análisis), dentro del marco dorado.

Cada elemento es una función que dibuja sobre una capa RGBA; icon() las
compone. La versión en pausa es la misma en gris.
"""
import math

from PIL import Image, ImageDraw, ImageFilter, ImageOps

from constants import (MASTER_SIZE, BG_TOP, BG_BOTTOM, GOLD_DARK, GOLD, GOLD_LIGHT, LENS, LENS_CORE, WHITE,
                       CORNER_RADIUS, FRAME_WIDTH, BARS, BAR_WIDTH, BAR_GAP, BARS_BOTTOM, BARS_TOP, BARS_LEFT,
                       LENS_CENTER, LENS_RADIUS, RING_WIDTH, HANDLE_WIDTH, HANDLE_LENGTH)


# --------------------------------------------------------------------------
# Utilidades
# --------------------------------------------------------------------------
def layer():
    return Image.new("RGBA", (MASTER_SIZE, MASTER_SIZE), (0, 0, 0, 0))


def mix(a, b, t):
    """Color intermedio entre a y b (t de 0 a 1)."""
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def vertical_gradient(top, bottom):
    im = layer()
    d = ImageDraw.Draw(im)
    for y in range(MASTER_SIZE):
        d.line([(0, y), (MASTER_SIZE, y)], fill=mix(top, bottom, y / (MASTER_SIZE - 1)) + (255,))
    return im


def rounded_mask(inset, radius):
    m = Image.new("L", (MASTER_SIZE, MASTER_SIZE), 0)
    ImageDraw.Draw(m).rounded_rectangle([inset, inset, MASTER_SIZE - 1 - inset, MASTER_SIZE - 1 - inset], radius, fill=255)
    return m


# --------------------------------------------------------------------------
# Elementos
# --------------------------------------------------------------------------
def background(base):
    base.paste(vertical_gradient(BG_TOP, BG_BOTTOM), (0, 0), rounded_mask(0, CORNER_RADIUS))


def frame(base):
    """Marco dorado: degradado de oscuro a claro, solo en el borde."""
    ring = vertical_gradient(GOLD_LIGHT, GOLD_DARK)
    outer = rounded_mask(0, CORNER_RADIUS)
    inner = rounded_mask(FRAME_WIDTH, CORNER_RADIUS - FRAME_WIDTH)
    mask = Image.composite(Image.new("L", outer.size, 0), outer, inner)
    base.paste(ring, (0, 0), mask)


def bars(base):
    d = ImageDraw.Draw(base)
    span = BARS_BOTTOM - BARS_TOP
    for i, height in enumerate(BARS):
        x0 = BARS_LEFT + i * (BAR_WIDTH + BAR_GAP)
        y0 = BARS_BOTTOM - round(span * height)
        d.rounded_rectangle([x0, y0, x0 + BAR_WIDTH, BARS_BOTTOM], 12, fill=GOLD + (255,), outline=GOLD_DARK + (255,), width=6)
        d.rounded_rectangle([x0 + 12, y0 + 12, x0 + 26, BARS_BOTTOM - 12], 6, fill=GOLD_LIGHT + (150,))


def lens_glow(base):
    """Halo azul alrededor del cristal, para que destaque sobre las barras."""
    glow = layer()
    cx, cy = LENS_CENTER
    r = LENS_RADIUS + 26
    ImageDraw.Draw(glow).ellipse([cx - r, cy - r, cx + r, cy + r], fill=LENS + (120,))
    base.alpha_composite(glow.filter(ImageFilter.GaussianBlur(22)))


def magnifier(base):
    d = ImageDraw.Draw(base)
    cx, cy = LENS_CENTER
    r = LENS_RADIUS
    angle = math.radians(45)
    start = (cx + (r + RING_WIDTH / 2) * math.cos(angle), cy + (r + RING_WIDTH / 2) * math.sin(angle))
    end = (start[0] + HANDLE_LENGTH * math.cos(angle), start[1] + HANDLE_LENGTH * math.sin(angle))
    d.line([start, end], fill=GOLD_DARK + (255,), width=HANDLE_WIDTH + 12)
    d.line([start, end], fill=GOLD + (255,), width=HANDLE_WIDTH)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=mix(LENS, BG_BOTTOM, 0.45) + (215,))
    d.ellipse([cx - r * 0.55, cy - r * 0.75, cx - r * 0.05, cy - r * 0.3], fill=LENS_CORE + (150,))
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=GOLD_LIGHT + (255,), width=RING_WIDTH)
    d.ellipse([cx - r - 8, cy - r - 8, cx + r + 8, cy + r + 8], outline=GOLD_DARK + (255,), width=8)


def icon():
    base = layer()
    background(base)
    bars(base)
    lens_glow(base)
    magnifier(base)
    frame(base)
    return base


def paused_icon():
    """La misma, en gris: así se ve en la bandeja que está en pausa."""
    im = icon()
    gray = ImageOps.grayscale(im.convert("RGB")).convert("RGBA")
    gray.putalpha(im.getchannel("A"))
    return gray
