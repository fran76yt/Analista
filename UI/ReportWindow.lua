--[[
Ventana del informe (/analista y el botón del minimapa)
=======================================================

A la izquierda, las visitas y sus jefes (UI/FightList.lua); a la derecha, el
detalle del jefe elegido (UI/FightDetail.lua). Al abrirla se elige el jefe
más reciente. Si no hay informe para este personaje, explica qué hacer.

El informe se carga con el addon, así que lo que se ve es lo que había al
entrar o al hacer el último /reload.
]]

local _, ns = ...
local Const, Api, Report, Storage, Format = ns.Const, ns.Api, ns.Report, ns.Storage, ns.Format
local W = Const.WINDOW

local ReportWindow = {}
ns.ReportWindow = ReportWindow

local frame, list, detail, empty

local function bodyHeight()
    return W.HEIGHT + W.TOP - W.PADDING
end

local function title()
    local generated = Report.Generated()
    local base = ("%s  %s"):format(Const.TITLE, Api.AddOnVersion())
    return generated and ("%s  ·  análisis del %s"):format(base, Format.Stamp(generated)) or base
end

local function emptyText()
    if not Report.Available() then
        return "Aún no hay ningún análisis.\n\nJuega una mazmorra o banda con el registro de combate activado "
            .. "(FranTools lo enciende solo), " .. Const.ANALYZER_HINT .. "."
    end
    return ("El último análisis no trae nada de %s.\n\nEntra en una mazmorra o banda con este personaje, "
        .. "%s."):format(Api.UnitName("player") or "este personaje", Const.ANALYZER_HINT)
end

local function build()
    frame = ns.Panel.Create({
        name = W.NAME, title = title(), width = W.WIDTH, height = W.HEIGHT,
        settings = Storage.Settings, pointKey = W.POINT_KEY,
        onShow = function() ReportWindow.Refresh() end,
    })
    local detailWidth = W.WIDTH - W.LIST_WIDTH - 3 * W.PADDING
    list = ns.FightList.Create(frame, W.LIST_WIDTH, bodyHeight(), function(run, fight) detail:Show(run, fight) end)
    list.scroll.frame:SetPoint("TOPLEFT", W.PADDING, W.TOP)
    detail = ns.FightDetail.Create(frame, detailWidth, bodyHeight())
    detail.scroll.frame:SetPoint("TOPLEFT", W.LIST_WIDTH + 2 * W.PADDING, W.TOP)
    empty = frame:CreateFontString(nil, "OVERLAY", "GameFontHighlight")
    empty:SetPoint("CENTER")
    empty:SetWidth(W.WIDTH - 4 * W.PADDING)
    empty:SetJustifyH("CENTER")
end

-- Vuelve a leer el informe y elige el jefe más reciente.
function ReportWindow.Refresh()
    if not frame then return end
    frame:SetTitleText(title())
    local runs = Report.Runs()
    local has = #runs > 0
    list.scroll.frame:SetShown(has)
    detail.scroll.frame:SetShown(has)
    empty:SetShown(not has)
    if not has then
        empty:SetText(emptyText())
        return
    end
    list:SetRuns(runs)
    list:Select(runs[1], runs[1].fights[1])
    Storage.SetLastSeen(runs[1].stamp)
end

function ReportWindow.Toggle()
    if not frame then build() end
    frame:SetShown(not frame:IsShown())
end

-- Para las pruebas y para /dump Analista.ReportWindow.Current().
function ReportWindow.Current()
    return detail and detail.fight
end
