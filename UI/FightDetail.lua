--[[
Detalle de una pelea
====================

La parte derecha de la ventana: el jefe elegido en la lista, con sus datos
y sus puntos de mejora (lo más importante arriba, como los ordena el
analizador), y al final de dónde sale el daño.

  Rethilgore
  Castillo de Colmillo Oscuro · 24/11 22:06 · 26,5 s · 56 DPS
  4 por mejorar · 1 mejorables · 1 bien
  [x] Corrupción sobre el jefe el 68 % del tiempo
      La primera vez, a los 7 s. Se cayó 1 vez; ...
  ...
  De dónde sale tu daño
      Corrupción  35 %   ...
  Tus talentos en esta visita
      Corrupción mejorada 5/5  ·  Supresión 3/5  ·  ...

  local detail = ns.FightDetail.Create(parent, width, height)
  detail:Show(run, fight)

Los bloques de cada punto se reutilizan (pool) y miden lo que ocupa su
texto, que puede ser de varias líneas.
]]

local _, ns = ...
local Const, Format, Report = ns.Const, ns.Format, ns.Report
local W = Const.WINDOW
local C = W.COLORS

local FightDetail = {}
ns.FightDetail = FightDetail

local ICON_GAP = 6
local DETAIL_INDENT = Const.KIND_ICON_SIZE + ICON_GAP

local function text(parent, font, width)
    local fs = parent:CreateFontString(nil, "OVERLAY", font)
    fs:SetJustifyH("LEFT")
    fs:SetWordWrap(true)
    if width then fs:SetWidth(width) end
    return fs
end

--------------------------------------------------------------------------------
-- Cabecera
--------------------------------------------------------------------------------

local function newHeader(content, width)
    local h = {}
    h.title = text(content, "GameFontNormalLarge", width)
    h.title:SetPoint("TOPLEFT", 0, 0)
    h.sub = text(content, "GameFontHighlightSmall", width)
    h.sub:SetTextColor(unpack(C.LABEL))
    h.counts = text(content, "GameFontHighlightSmall", width)
    return h
end

local function subtitle(run, fight)
    local parts = { run.zone, Format.Stamp(fight.stamp), Format.Duration(fight.duration),
                    Format.Number(fight.dps) .. " DPS" }
    if not fight.success then parts[#parts + 1] = Format.InKind("bad", "sin matar") end
    return table.concat(parts, "  ·  ")
end

-- Coloca la cabecera y devuelve dónde empieza lo siguiente.
local function fillHeader(h, run, fight)
    h.title:SetText(fight.name)
    h.sub:SetText(subtitle(run, fight))
    h.counts:SetText(Format.Counts(Report.Counts(fight)))
    local y = h.title:GetStringHeight() + 4
    h.sub:SetPoint("TOPLEFT", 0, -y)
    y = y + h.sub:GetStringHeight() + 4
    h.counts:SetPoint("TOPLEFT", 0, -y)
    return y + h.counts:GetStringHeight() + W.GAP * 2
end

--------------------------------------------------------------------------------
-- Puntos de mejora
--------------------------------------------------------------------------------

local function newFinding(detail)
    local content, width = detail.scroll.content, detail.scroll.width
    local b = CreateFrame("Frame", nil, content)
    b:SetWidth(width)
    b.icon = b:CreateTexture(nil, "ARTWORK")
    b.icon:SetSize(Const.KIND_ICON_SIZE, Const.KIND_ICON_SIZE)
    b.icon:SetPoint("TOPLEFT", 0, 0)
    b.title = text(b, "GameFontHighlight", width - DETAIL_INDENT)
    b.title:SetPoint("TOPLEFT", DETAIL_INDENT, 0)
    b.detail = text(b, "GameFontHighlightSmall", width - DETAIL_INDENT)
    b.detail:SetTextColor(unpack(C.DETAIL))
    return b
end

-- Rellena un bloque y devuelve su alto.
local function fillFinding(b, finding)
    local kind = Const.KINDS[finding.kind] or Const.KINDS.info
    b.icon:SetTexture(kind.icon)
    b.title:SetText(finding.title)
    b.title:SetTextColor(unpack(kind.color))
    local h = b.title:GetStringHeight()
    if finding.detail and finding.detail ~= "" then
        b.detail:SetText(finding.detail)
        b.detail:SetPoint("TOPLEFT", DETAIL_INDENT, -(h + 2))
        b.detail:Show()
        h = h + 2 + b.detail:GetStringHeight()
    else
        b.detail:Hide()
    end
    b:SetHeight(h)
    return h
end

--------------------------------------------------------------------------------
-- Secciones del final: un título y unas líneas (daño, talentos)
--------------------------------------------------------------------------------

local function newSection(content, width, title)
    local d = {}
    d.title = text(content, "GameFontNormal", width)
    d.title:SetText(title)
    d.title:SetTextColor(unpack(C.HEADER))
    d.lines = text(content, "GameFontHighlightSmall", width - DETAIL_INDENT)
    return d
end

-- Coloca la sección en y (o la oculta si no hay texto) y devuelve dónde
-- empieza lo siguiente.
local function fillSection(d, body, y)
    d.title:SetShown(body ~= nil)
    d.lines:SetShown(body ~= nil)
    if not body then return y end
    d.title:SetPoint("TOPLEFT", 0, -y)
    y = y + d.title:GetStringHeight() + 4
    d.lines:SetText(body)
    d.lines:SetPoint("TOPLEFT", DETAIL_INDENT, -y)
    return y + d.lines:GetStringHeight() + W.GAP * 2
end

local function damageText(fight)
    local spells = fight.stats and fight.stats.topSpells or {}
    if #spells == 0 then return nil end
    local lines = {}
    for _, s in ipairs(spells) do
        lines[#lines + 1] = ("%s  %d %%  (%s)"):format(s.name, math.floor(s.share + 0.5), Format.Number(s.amount))
    end
    return table.concat(lines, "\n")
end

-- Los talentos que llevabas en la visita (los apunta el addon; las visitas
-- de antes de apuntarlos no los tienen).
local function talentsText(run)
    if not run.talents then return "Sin apuntar: la visita es de antes de que el addon guardara tus talentos." end
    local parts = {}
    for _, t in ipairs(run.talents) do parts[#parts + 1] = ("%s %d/%d"):format(t.name, t.rank, t.max) end
    return #parts > 0 and table.concat(parts, "  ·  ") or "Ninguno."
end

--------------------------------------------------------------------------------
-- API
--------------------------------------------------------------------------------

local methods = {}

function methods:Show(run, fight)
    local y = fillHeader(self.header, run, fight)
    for _, b in ipairs(self.pool) do b:Hide() end
    for i, finding in ipairs(fight.findings or {}) do
        local b = self.pool[i] or newFinding(self)
        self.pool[i] = b
        b:SetPoint("TOPLEFT", 0, -y)
        b:Show()
        y = y + fillFinding(b, finding) + W.GAP
    end
    y = fillSection(self.damage, damageText(fight), y + W.GAP)
    y = fillSection(self.talents, talentsText(run), y)
    self.scroll:SetContentHeight(y)
    self.scroll:ToTop()
    self.fight = fight
end

function FightDetail.Create(parent, width, height)
    local scroll = ns.Scroll.Create(parent, width, height)
    local detail = { scroll = scroll, pool = {} }
    detail.header = newHeader(scroll.content, scroll.width)
    detail.damage = newSection(scroll.content, scroll.width, "De dónde sale tu daño")
    detail.talents = newSection(scroll.content, scroll.width, "Tus talentos en esta visita")
    for name, fn in pairs(methods) do detail[name] = fn end
    return detail
end
