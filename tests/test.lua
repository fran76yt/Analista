--[[
Pruebas de Analista (el addon)
==================================

Las ejecuta tests/run.js después de cargar la API simulada
(tests/api_stubs.lua) y el addon. Cada check() que pasa escribe "ok" y el
primero que falla para con un error. Al final, __SV guarda las
SavedVariables del personaje para revisarlas (tests/out/).

El informe de verdad (Data/Report.lua) puede estar o no según el equipo:
aquí se pone uno inventado en la variable global antes de probar nada. El
analizador tiene sus propias pruebas en Analyzer/test/.
]]

local ns = Analista
local function check(cond, msg) if not cond then error("FALLO: " .. msg) end io.write("ok  ", msg, "\n") end
local function hasPrinted(text) for _, l in ipairs(printed) do if l:find(text, 1, true) then return true end end end
local function step(event, ...) fire(event, ...) runTimers() end

function UnitName(unit) if unit == "player" then return "Bruja" end end
function GetRealmName() return "Reino" end

local function finding(kind, title, detail) return { kind = kind, title = title, detail = detail or "" } end
local bossA = {
    name = "Rethilgore", stamp = "2026-11-24 22:06", duration = 26.5, success = true, dps = 56,
    findings = {
        finding("bad", "Corrupción sobre el jefe el 68 % del tiempo", "Se cayó 1 vez."),
        finding("bad", "Sin maná el 32 % de la pelea", "Bajaste hasta el 4 %."),
        finding("good", "Lanzando hechizos el 91 % del tiempo"),
    },
    stats = { dps = 56, topSpells = { { name = "Corrupción", amount = 520, share = 35.2 } } },
}
local bossB = { name = "Zarpador", stamp = "2026-11-24 22:12", duration = 112, success = false, dps = 1475,
                findings = { finding("good", "Maná bien llevado") }, stats = { dps = 1475 } }
local REPORT = {
    version = 1, generated = "2026-11-25 10:00",
    warnings = { 'mala.json: regla 2: la condición "x" no existe' },
    characters = {
        { name = "Otro", full = "Otro-Reino-EU", runs = { { zone = "Otra", stamp = "2026-11-20 20:00", fights = { bossB } } } },
        { name = "Bruja", full = "Bruja-OtroReino-EU", runs = {} },
        { name = "Bruja", full = "Bruja-Reino-EU", class = "WARLOCK", runs = {
            { zone = "Castillo de Colmillo Oscuro", stamp = "2026-11-24 22:02", fights = { bossA, bossB } },
            { zone = "Las Minas de la Muerte", stamp = "2026-11-20 21:00", fights = { bossB } },
        } },
    },
}
AnalistaData = REPORT

fire("ADDON_LOADED", __ADDON)
loggedIn = true

-- textos
local F = ns.Format
check(F.Number(26549) == "26.549" and F.Number(1475) == "1.475" and F.Number(56.4) == "56" and F.Number(123456) == "123.456", "números con punto de miles")
check(F.Duration(26.54) == "26,5 s" and F.Duration(20) == "20 s" and F.Duration(112) == "1:52", "duraciones")
check(F.Stamp("2026-11-24 22:02") == "24/11 22:02", "fechas cortas")
check(F.Counts({ bad = 2, warn = 0, info = 1, good = 3 }):find("2 por mejorar", 1, true) and not F.Counts({ info = 1 }):find("datos"), "resumen de niveles sin los datos sueltos")

-- el informe de este personaje
check(ns.Report.Available() and ns.Report.Generated() == "2026-11-25 10:00", "hay informe y se sabe de cuándo es")
check(ns.Report.Character().full == "Bruja-Reino-EU", "con dos personajes del mismo nombre, el de este reino")
check(#ns.Report.Runs() == 2 and ns.Report.Counts(bossA).bad == 2, "sus visitas y cuántos puntos tiene cada jefe")

-- aviso al entrar
printed = {}
step("PLAYER_LOGIN")
check(hasPrinted("análisis nuevo de Castillo de Colmillo Oscuro (24/11 22:02): 2 jefes, 2 puntos por mejorar"), "al entrar avisa del análisis nuevo")
check(hasPrinted("una rotación tiene errores y no se usa: mala.json: regla 2"), "y de las rotaciones con errores")
check(AnalistaChar.lastSeen == "2026-11-24 22:02", "y lo da por visto")
printed = {}
step("PLAYER_LOGIN")
check(not hasPrinted("análisis nuevo"), "el mismo análisis no se avisa dos veces")

-- ventana
local mb = _G.AnalistaMinimapButton
check(mb ~= nil, "botón del minimapa")
rawget(mb, "_OnClick")(mb, "LeftButton")
local win = _G.AnalistaWindow
check(win and rawget(win, "_shown") == true, "clic: abre el informe")
check(ns.ReportWindow.Current() == bossA, "y enseña el jefe más reciente")
check(rawget(win.TitleText, "_text"):find("análisis del 25/11 10:00", 1, true), "el título dice de cuándo es el análisis")

local function rowFor(fight)
    for _, f in ipairs(frames) do if rawget(f, "fight") == fight and rawget(f, "_OnClick") and rawget(f, "_shown") then return f end end
end
local row = rowFor(bossB)
check(row ~= nil, "cada jefe tiene su fila en la lista")
rawget(row, "_OnClick")(row)
check(ns.ReportWindow.Current() == bossB, "al pulsar otro jefe se ve su detalle")
check(rawget(row.name, "_text") == "Zarpador (sin matar)" and rawget(row.dps, "_text") == "1.475", "la fila dice si no se mató y el DPS")

SlashCmdList.ANALISTA("")
check(rawget(win, "_shown") == false, "/analista la cierra")

-- sin informe
AnalistaData = nil
ns.ReportWindow.Refresh()
local emptyShown = false
for _, f in ipairs(frames) do
    local t = rawget(f, "_text")
    if t and t:find("Aún no hay ningún análisis", 1, true) and rawget(f, "_shown") then emptyShown = true end
end
check(emptyShown, "sin informe explica cómo conseguirlo")
printed = {}
SlashCmdList.ANALISTA("ayuda")
check(hasPrinted("versión 0.1.0; aún no hay informe") and hasPrinted("/analista minimapa"), "la ayuda dice la versión y si hay informe")
AnalistaData = REPORT

-- minimapa y errores
SlashCmdList.ANALISTA("minimapa")
check(AnalistaChar.minimap.hidden == true and rawget(mb, "_shown") == false, "/analista minimapa lo oculta y lo recuerda")
SlashCmdList.ANALISTA("minimapa")
printed = {}
SlashCmdList.ANALISTA("errores")
check(hasPrinted("no hay errores apuntados"), "/analista errores")

check(not hasPrinted("ERROR"), "sin errores de Lua")

__SV = dumpSV()
