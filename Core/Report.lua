--[[
El informe del analizador
=========================

Lee la tabla que deja el analizador en Data/Report.lua (Const.REPORT_GLOBAL)
y da lo que corresponde al personaje que está jugando. El archivo trae a
todos los personajes analizados; se elige por el nombre (el registro lo
escribe como "Nombre-Reino-Región") y, si hay dos con el mismo nombre en
reinos distintos, por el reino.

  Report.Available()     si hay informe y es de un formato que se entiende
  Report.Generated()     cuándo se hizo ("AAAA-MM-DD hh:mm")
  Report.Character()     el del personaje, o nil: { name, full, class, runs }
  Report.Runs()          sus visitas, de la más nueva a la más antigua
  Report.Counts(fight)   cuántos puntos de cada nivel tiene una pelea
  Report.Warnings()      problemas del análisis (rotaciones con errores)
]]

local _, ns = ...
local Const, Api = ns.Const, ns.Api

local Report = {}
ns.Report = Report

local function data()
    local d = _G[Const.REPORT_GLOBAL]
    return type(d) == "table" and d or nil
end

function Report.Available()
    local d = data()
    return d ~= nil and d.version == Const.REPORT_VERSION
end

function Report.Generated()
    local d = data()
    return d and d.generated
end

-- "Mi Reino" -> "MiReino": así aparece en los nombres del registro.
local function compactRealm()
    return (Api.RealmName() or ""):gsub("%s+", "")
end

local function candidates(name)
    local list = {}
    for _, c in ipairs(Report.Available() and data().characters or {}) do
        if c.name == name then list[#list + 1] = c end
    end
    return list
end

-- Si el reino es una de las piezas del nombre completo ("Bruja-Reino-EU"),
-- entera: "Reino" no debe encajar con "OtroReino".
local function onRealm(full, realm)
    for piece in (full .. "-"):gmatch("([^-]*)-") do
        if piece == realm then return true end
    end
    return false
end

function Report.Character()
    local list = candidates(Api.UnitName("player"))
    if #list <= 1 then return list[1] end
    local realm = compactRealm()
    for _, c in ipairs(list) do
        if realm ~= "" and onRealm(c.full, realm) then return c end
    end
    return list[1]
end

function Report.Runs()
    local c = Report.Character()
    return c and c.runs or {}
end

function Report.Warnings()
    local d = data()
    return (Report.Available() and d.warnings) or {}
end

function Report.Counts(fight)
    local counts = { bad = 0, warn = 0, info = 0, good = 0 }
    for _, f in ipairs(fight.findings or {}) do
        if counts[f.kind] then counts[f.kind] = counts[f.kind] + 1 end
    end
    return counts
end
