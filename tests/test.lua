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
            { zone = "Castillo de Colmillo Oscuro", stamp = "2026-11-24 22:02", fights = { bossA, bossB },
              talents = { { name = "Corrupción mejorada", rank = 5, max = 5 }, { name = "Supresión", rank = 3, max = 5 } } },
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
local function shownText(text)
    for _, f in ipairs(frames) do
        local t = rawget(f, "_text")
        if t and t:find(text, 1, true) and rawget(f, "_shown") ~= false then return true end
    end
end
check(shownText("Corrupción mejorada 5/5  ·  Supresión 3/5"), "el detalle enseña los talentos de la visita")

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

-- talentos (árbol moderno: C_ClassTalents / C_Traits)
local GUID = "Player-1-0000000A"
function UnitGUID(u) if u == "player" then return GUID end end
local nodes = {
    { ranksPurchased = 5, maxRanks = 5, activeEntry = { entryID = 11 } },
    { ranksPurchased = 0, activeRank = 1, maxRanks = 1, activeEntry = { entryID = 12 } },   -- de base, no elegido
    { ranksPurchased = 2, maxRanks = 3, activeEntry = { entryID = 13 } },
}
local spellOfEntry = { [11] = 17810, [12] = 999, [13] = 18094 }
C_ClassTalents = { GetActiveConfigID = function() return 7 end }
C_Traits = {
    GetConfigInfo = function() return { treeIDs = { 1 } } end,
    GetTreeNodes = function() return { 1, 2, 3 } end,
    GetNodeInfo = function(_, id) return nodes[id] end,
    GetEntryInfo = function(_, entryID) return { definitionID = entryID } end,
    GetDefinitionInfo = function(id) return { spellID = spellOfEntry[id] } end,
}
spellnames[17810] = "Corrupción mejorada"
spellnames[18094] = "Ocaso"
step("PLAYER_ENTERING_WORLD")
local history = AnalistaTalents and AnalistaTalents[GUID]
check(history and #history == 1 and #history[1].talents == 2, "al entrar apunta los talentos elegidos, sin los de base")
check(history[1].talents[1].name == "Corrupción mejorada" and history[1].talents[1].rank == 5 and history[1].time == 1762200000, "con su nombre, rango y hora")
step("PLAYER_ENTERING_WORLD")
check(#history == 1, "si no cambian, no apunta otra entrada")
nodes[3].ranksPurchased = 3
step("TRAIT_CONFIG_UPDATED")
check(#history == 2 and history[2].talents[2].rank == 3, "al cambiarlos, entrada nueva")
C_Traits.GetConfigInfo = function() error("sin datos aún") end
step("PLAYER_ENTERING_WORLD")
check(#history == 2, "si la API falla, no apunta nada ni da error")

check(not hasPrinted("ERROR"), "sin errores de Lua")

__SV = dumpSV()
