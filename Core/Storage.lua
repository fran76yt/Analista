--[[
Almacenamiento (SavedVariables)
===============================

Único módulo que toca la variable guardada del personaje (declarada en el
.toc). WoW la carga antes de PLAYER_LOGIN y la escribe al hacer /reload, al
cerrar sesión o al salir.

  AnalistaChar (cada personaje)
    point      posición de la ventana: { punto, punto relativo, x, y }
    minimap    botón del minimapa: angle (grados) y hidden
    lastSeen   fecha de la última visita analizada que ya se avisó en el
               chat, para no repetir el aviso en cada /reload

  AnalistaTalents (de la cuenta, para que el analizador la encuentre sin
  saber el nombre del reino ni del personaje)
    [GUID del personaje] = { { time, talents = { { id, rank, max, name } } } }
               historial de talentos (Core/Talents.lua), por orden

(AnalistaLog, la de los errores, es de Libs/FranLib/ErrorLog.lua. El
informe no se guarda: lo escribe el analizador en Data/Report.lua.)
]]

local _, ns = ...

local Storage = {}
ns.Storage = Storage

local function character()
    AnalistaChar = AnalistaChar or {}
    return AnalistaChar
end

-- Preferencias del personaje. Devuelve la tabla misma: quien la recibe la
-- modifica y WoW la guardará al escribir las SavedVariables.
function Storage.Settings()
    return character()
end

function Storage.Minimap()
    local c = character()
    c.minimap = c.minimap or {}
    return c.minimap
end

function Storage.LastSeen()
    return character().lastSeen
end

function Storage.SetLastSeen(stamp)
    character().lastSeen = stamp
end

-- Historial de talentos de un personaje (lista que se modifica en el sitio).
function Storage.TalentHistory(guid)
    AnalistaTalents = AnalistaTalents or {}
    AnalistaTalents[guid] = AnalistaTalents[guid] or {}
    return AnalistaTalents[guid]
end
