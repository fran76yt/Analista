"""
Genera los iconos de la aplicación de Analista
==================================================

  python App/branding/make_icon.py

Escribe App/Analista.ico (el del .exe y la bandeja), su versión gris en
pausa y una vista previa en PNG. Hace falta Pillow (pip install pillow). Los
.ico se suben al repositorio, así que solo hay que volver a generarlos si se
cambia el dibujo.
"""
from constants import ICON_FILE, PAUSED_ICON_FILE, PREVIEW_FILE, ICO_SIZES
from draw import icon, paused_icon


def save_ico(image, path):
    # Cada tamaño como BMP, no como PNG (lo que hace Pillow por defecto): el
    # Icon de .NET Framework no sabe dibujar los PNG de dentro de un .ico y
    # en la ventana salía ruido.
    image.save(path, format="ICO", sizes=[(s, s) for s in ICO_SIZES], bitmap_format="bmp")
    print("escrito", path)


def main():
    normal = icon()
    save_ico(normal, ICON_FILE)
    save_ico(paused_icon(), PAUSED_ICON_FILE)
    normal.resize((256, 256)).save(PREVIEW_FILE)
    print("escrito", PREVIEW_FILE)


if __name__ == "__main__":
    main()
