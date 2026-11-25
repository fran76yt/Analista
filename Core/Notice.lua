--[[
Aviso de análisis nuevo
=======================

Al entrar (o tras un /reload), si el informe trae una visita de este
personaje que aún no se ha visto, lo dice una vez en el chat con un resumen:

  Analista: análisis nuevo de Castillo de Colmillo Oscuro (24/11 22:02):
  8 jefes, 31 puntos por mejorar. /analista para verlo.

La visita se da por vista al avisar o al abrir la ventana (Storage.LastSeen),
para que el aviso no salga en cada /reload.

Si alguna rotación (Rotations/*.json) tiene errores, el analizador no la usa:
también se dice al entrar, con el error, para que se corrija.
]]

local _, ns = ...
local Util, Report, Storage, Format = ns.Util, ns.Report, ns.Storage, ns.Format

local Notice = {}
ns.Notice = Notice

-- Se espera un poco tras entrar: el chat aún se está montando y otros addons
-- llenan esas primeras líneas.
local DELAY = 3

local function badCount(run)
    local n = 0
    for _, fight in ipairs(run.fights) do n = n + Report.Counts(fight).bad end
    return n
end

local function warnRotations()
    for _, w in ipairs(Report.Warnings()) do
        Util.Print("una rotación tiene errores y no se usa: %s", w)
    end
end

function Notice.Check()
    warnRotations()
    local run = Report.Runs()[1]
    if not run or run.stamp == Storage.LastSeen() then return end
    Storage.SetLastSeen(run.stamp)
    local bosses = #run.fights
    Util.Print("análisis nuevo de %s (%s): %d %s, %d puntos por mejorar. /analista para verlo.",
        run.zone, Format.Stamp(run.stamp), bosses, bosses == 1 and "jefe" or "jefes", badCount(run))
end

Util.On("PLAYER_LOGIN", function() Util.After(DELAY, Notice.Check) end)
