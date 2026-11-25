--[[
Lista de visitas y jefes
========================

La columna de la izquierda de la ventana: cada visita a una mazmorra (la más
nueva arriba) con sus jefes debajo. Cada jefe dice su DPS y cuántos puntos
por mejorar tiene; al pulsarlo se enseña su detalle.

  ┌──────────────────────────┐
  │ Castillo de Colmillo O.  │  visita
  │ 24/11 22:02              │
  │  Rethilgore      56   4  │  jefe: DPS y puntos por mejorar
  │  Zarpador        38   5  │
  └──────────────────────────┘

  local list = ns.FightList.Create(parent, width, height, onSelect)
  list:SetRuns(runs)        -- onSelect(run, fight) al pulsar un jefe
  list:Select(run, fight)

Las filas se reutilizan (pool): al poner otras visitas no se crean marcos
nuevos, se sacan los que ya había.
]]

local _, ns = ...
local Const, Format, Report = ns.Const, ns.Format, ns.Report
local W = Const.WINDOW
local C = W.COLORS

local FightList = {}
ns.FightList = FightList

local DPS_WIDTH = 44
local COUNT_WIDTH = 26

--------------------------------------------------------------------------------
-- Filas
--------------------------------------------------------------------------------

local function text(parent, font, justify)
    local fs = parent:CreateFontString(nil, "OVERLAY", font)
    fs:SetJustifyH(justify or "LEFT")
    fs:SetWordWrap(false)
    return fs
end

local function fillTexture(parent, color)
    local t = parent:CreateTexture(nil, "BACKGROUND")
    t:SetColorTexture(unpack(color))
    t:SetAllPoints()
    return t
end

local function newHeader(list)
    local h = CreateFrame("Frame", nil, list.scroll.content)
    h:SetSize(list.scroll.width, W.HEADER_HEIGHT * 2)
    h.zone = text(h, "GameFontNormal")
    h.zone:SetPoint("TOPLEFT", 2, -2)
    h.zone:SetWidth(list.scroll.width - 4)
    h.zone:SetTextColor(unpack(C.HEADER))
    h.stamp = text(h, "GameFontNormalSmall")
    h.stamp:SetPoint("TOPLEFT", 2, -2 - W.HEADER_HEIGHT * 0.8)
    h.stamp:SetTextColor(unpack(C.LABEL))
    return h
end

local function newRow(list)
    local b = CreateFrame("Button", nil, list.scroll.content)
    b:SetSize(list.scroll.width, W.ROW_HEIGHT)
    b.selected = fillTexture(b, C.SELECTED)
    b.hover = fillTexture(b, C.HOVER)
    b.hover:Hide()
    b:SetScript("OnEnter", function(self) self.hover:Show() end)
    b:SetScript("OnLeave", function(self) self.hover:Hide() end)
    b:SetScript("OnClick", function(self) list:Select(self.run, self.fight) end)
    local nameWidth = list.scroll.width - DPS_WIDTH - COUNT_WIDTH - 12
    b.name = text(b, "GameFontHighlightSmall")
    b.name:SetPoint("LEFT", 8, 0)
    b.name:SetWidth(nameWidth)
    b.dps = text(b, "GameFontHighlightSmall", "RIGHT")
    b.dps:SetPoint("RIGHT", -COUNT_WIDTH - 2, 0)
    b.dps:SetWidth(DPS_WIDTH)
    b.count = text(b, "GameFontNormalSmall", "RIGHT")
    b.count:SetPoint("RIGHT", -2, 0)
    b.count:SetWidth(COUNT_WIDTH)
    return b
end

-- Saca un marco del pool (o crea uno) y lo deja a la vista.
local function take(list, pool, make)
    local used = list.used[pool] + 1
    list.used[pool] = used
    local f = list.pools[pool][used] or make(list)
    list.pools[pool][used] = f
    f:Show()
    return f
end

local function fillHeader(h, run)
    h.zone:SetText(run.zone)
    h.stamp:SetText(Format.Stamp(run.stamp))
end

-- Lo que se ve a la derecha de un jefe: cuántos puntos por mejorar tiene, o
-- el icono de bien si no tiene ninguno.
local function countText(fight)
    local bad = Report.Counts(fight).bad
    if bad == 0 then return Format.KindIcon("good") end
    return Format.InKind("bad", tostring(bad))
end

local function fillRow(b, run, fight)
    b.run, b.fight = run, fight
    local name = fight.success and fight.name or (fight.name .. " (sin matar)")
    b.name:SetText(name)
    b.dps:SetText(Format.Number(fight.dps))
    b.count:SetText(countText(fight))
end

--------------------------------------------------------------------------------
-- API de la lista
--------------------------------------------------------------------------------

local methods = {}

local function hideAll(list)
    for pool, frames in pairs(list.pools) do
        for _, f in ipairs(frames) do f:Hide() end
        list.used[pool] = 0
    end
end

function methods:SetRuns(runs)
    hideAll(self)
    self.rows = {}
    local y = 0
    for _, run in ipairs(runs) do
        local h = take(self, "headers", newHeader)
        h:SetPoint("TOPLEFT", 0, -y)
        fillHeader(h, run)
        y = y + W.HEADER_HEIGHT * 2
        for _, fight in ipairs(run.fights) do
            local b = take(self, "rows", newRow)
            b:SetPoint("TOPLEFT", 0, -y)
            fillRow(b, run, fight)
            self.rows[#self.rows + 1] = b
            y = y + W.ROW_HEIGHT
        end
        y = y + W.GAP
    end
    self.scroll:SetContentHeight(y)
    self.scroll:ToTop()
end

function methods:Select(run, fight)
    for _, b in ipairs(self.rows or {}) do b.selected:SetShown(b.fight == fight) end
    self.current = fight
    if self.onSelect then self.onSelect(run, fight) end
end

function FightList.Create(parent, width, height, onSelect)
    local list = { scroll = ns.Scroll.Create(parent, width, height), onSelect = onSelect,
                   pools = { headers = {}, rows = {} }, used = { headers = 0, rows = 0 } }
    for name, fn in pairs(methods) do list[name] = fn end
    return list
end
