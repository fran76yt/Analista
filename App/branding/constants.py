"""
Medidas y colores del icono de Analista
===========================================

Mismo estilo que el de StreamDeckWoW (fondo azul arcano, marco dorado como
los iconos de WoW) para que se vean de la misma familia. Todo se dibuja a
MASTER_SIZE y se reduce después a cada tamaño del .ico.
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
APP_DIR = os.path.normpath(os.path.join(HERE, ".."))

# Archivos que se generan (los usa build.cmd al compilar y la propia aplicación).
ICON_FILE = os.path.join(APP_DIR, "Analista.ico")
PAUSED_ICON_FILE = os.path.join(APP_DIR, "Analista-paused.ico")
PREVIEW_FILE = os.path.join(HERE, "preview.png")

ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256]

MASTER_SIZE = 512

BG_TOP = (31, 46, 84)          # azul arcano
BG_BOTTOM = (9, 14, 30)        # casi negro
GOLD_DARK = (150, 104, 30)
GOLD = (222, 172, 64)
GOLD_LIGHT = (255, 232, 160)
LENS = (90, 190, 255)          # cristal de la lupa
LENS_CORE = (200, 240, 255)
WHITE = (255, 255, 255)

CORNER_RADIUS = 104
FRAME_WIDTH = 22

# Barras (de izquierda a derecha): alto en fracción del espacio disponible.
BARS = [0.38, 0.62, 0.86]
BAR_WIDTH = 64
BAR_GAP = 30
BARS_BOTTOM = 400
BARS_TOP = 120
BARS_LEFT = 104

# Lupa: centro, radio del cristal, grosor del aro y del mango.
LENS_CENTER = (318, 230)
LENS_RADIUS = 96
RING_WIDTH = 26
HANDLE_WIDTH = 46
HANDLE_LENGTH = 150
