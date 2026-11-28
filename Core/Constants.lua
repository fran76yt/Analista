--[[
Constantes
==========

Todos los valores fijos del addon en un único sitio: textos, colores y
medidas de la ventana.

WoW ejecuta cada archivo del addon pasándole dos valores: el nombre del addon
y una tabla privada que comparten todos sus archivos (ns, "namespace"). Así
se reparte el código en módulos sin crear variables globales.

El código común con los otros addons (utilidades, API del juego, registro
de errores, tooltips, botón del minimapa y ventanas) está en la librería
FranLib, incrustada en Libs/FranLib. Lo que necesita saber de este addon se
lo dice ns.FranLibConfig, al final de este archivo.

El análisis no se hace aquí: lo hace el programa de Analyzer/ fuera del
juego, a partir del registro de combate, y lo deja en Data/Report.lua
(variable global REPORT_GLOBAL), que el juego carga con el resto del addon.
]]

local addonName, ns = ...

-- Para inspeccionar el addon en el juego (/dump Analista.Report...).
_G.Analista = ns

local Const = {}
ns.Const = Const

Const.ADDON_NAME = addonName
Const.TITLE = "Analista"
-- Icono: un catalejo del propio juego.
Const.ICON = "Interface\\Icons\\INV_Misc_Spyglass_03"
Const.CHAT_PREFIX = "|T" .. Const.ICON .. ":14:14|t |cff33ff99Analista|r"

-- Variable global del informe (Data/Report.lua) y versión de su formato que
-- entiende este addon (la escribe el analizador).
Const.REPORT_GLOBAL = "AnalistaData"
Const.REPORT_VERSION = 1

-- Cómo se ejecuta el analizador, para los avisos.
Const.ANALYZER_HINT = "ejecuta el analizador (Analyzer: npm run analyze) y haz /reload"

-- Niveles de los puntos de mejora (los mismos del analizador): color RGB 0-1,
-- icono delante del título (texturas del juego: las fuentes no traen ✗ ni ✓)
-- y nombre para el resumen.
Const.KINDS = {
    bad = { color = { 1, 0.35, 0.35 }, icon = "Interface\\RaidFrame\\ReadyCheck-NotReady", label = "por mejorar" },
    warn = { color = { 1, 0.7, 0.2 }, icon = "Interface\\DialogFrame\\UI-Dialog-Icon-AlertNew", label = "mejorables" },
    info = { color = { 0.6, 0.75, 1 }, icon = "Interface\\FriendsFrame\\InformationIcon", label = "datos" },
    good = { color = { 0.4, 0.9, 0.4 }, icon = "Interface\\RaidFrame\\ReadyCheck-Ready", label = "bien" },
}
Const.KIND_ICON_SIZE = 14
Const.KIND_ORDER = { "bad", "warn", "info", "good" }

-- Historial de talentos (Core/Talents.lua).
Const.TALENTS = {
    DELAY = 2,          -- segundos tras el último cambio antes de apuntarlos
    MAX_ENTRIES = 100,  -- entradas que se guardan por personaje (las últimas)
}

-- Ventana del informe.
Const.WINDOW = {
    NAME = "AnalistaWindow",
    POINT_KEY = "point",          -- clave de la posición en AnalistaChar
    WIDTH = 720,
    HEIGHT = 460,
    PADDING = 12,
    TOP = -30,                    -- bajo la barra de título
    LIST_WIDTH = 230,             -- columna de la izquierda: visitas y jefes
    SCROLLBAR = 26,               -- lo que ocupa la barra de desplazamiento
    ROW_HEIGHT = 20,
    HEADER_HEIGHT = 22,
    GAP = 6,                      -- entre los puntos de mejora
    COLORS = {
        HEADER = { 1, 0.82, 0 },
        LABEL = { 0.65, 0.65, 0.65 },
        DETAIL = { 0.8, 0.8, 0.8 },
        SELECTED = { 1, 0.82, 0, 0.18 },
        HOVER = { 1, 1, 1, 0.06 },
        PANEL_BG = { 0, 0, 0, 0.25 },
    },
}

-- Lo que FranLib (Libs/FranLib, ver su Config.lua) necesita saber de este
-- addon: con qué icono y prefijo habla en el chat, dónde apunta sus errores y
-- cómo se llama su botón del minimapa.
ns.FranLibConfig = {
    icon = Const.ICON,
    chatPrefix = Const.CHAT_PREFIX,
    errorLog = { savedVar = "AnalistaLog", command = "/analista errores" },
    minimap = { buttonName = "AnalistaMinimapButton", defaultAngle = 250 },
}
