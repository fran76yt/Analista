--[[
Historial de talentos
=====================

El registro de combate no dice qué talentos llevabas, y una rotación no se
juzga igual con unos que con otros (Arruinar cambia el relleno, Ocaso hace
instantánea la Descarga...). Por eso el addon los apunta: al entrar y cada
vez que cambian, guarda la lista con la hora. El analizador (Analyzer/) lee
estas SavedVariables y, para cada visita, usa los talentos que llevabas en
ese momento.

Solo se apunta una entrada nueva si los talentos han cambiado: así cada
entrada dice "desde esta hora, estos talentos". La hora es time() (segundos
desde 1970), la misma escala que las horas del registro de combate.

Ojo: WoW escribe las SavedVariables al hacer /reload o salir, no al
momento. Si cambias de talentos y entras en una mazmorra sin recargar, el
analizador usará los de antes hasta el siguiente /reload; entonces vuelve a
analizar solo.
]]

local _, ns = ...
local Const, Util, Storage, TalentsApi = ns.Const, ns.Util, ns.Storage, ns.TalentsApi
local T = Const.TALENTS

local Talents = {}
ns.Talents = Talents

-- Huella de una lista de talentos para compararla con la anterior: los IDs
-- con su rango, en orden.
local function signature(talents)
    local parts = {}
    for _, t in ipairs(talents) do parts[#parts + 1] = t.id .. ":" .. t.rank end
    table.sort(parts)
    return table.concat(parts, ",")
end

local function trim(history)
    while #history > T.MAX_ENTRIES do table.remove(history, 1) end
end

-- Apunta los talentos actuales si han cambiado. Una lista vacía no se
-- apunta: suele ser que el juego aún no los ha cargado, y apuntarla haría
-- que cada entrada al juego dejara dos entradas (vacía y la buena).
function Talents.Record()
    local talents = TalentsApi.Read()
    local guid = TalentsApi.PlayerGUID()
    if not talents or #talents == 0 or not guid then return false end
    local history = Storage.TalentHistory(guid)
    local last = history[#history]
    if last and signature(last.talents) == signature(talents) then return false end
    history[#history + 1] = { time = time(), talents = talents }
    trim(history)
    return true
end

-- Los cambios llegan a ráfagas (un evento por nodo al cambiar de build):
-- se apuntan una vez, un poco después del último.
local recordSoon = Util.Debounce(T.DELAY, Talents.Record)

Util.On("PLAYER_ENTERING_WORLD", recordSoon)
Util.OnIfExists("TRAIT_CONFIG_UPDATED", recordSoon)
Util.OnIfExists("PLAYER_TALENT_UPDATE", recordSoon)
