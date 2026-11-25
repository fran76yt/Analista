--[[
Ventana con título
==================

Parte de FranLib (ver Config.lua): se edita en el repositorio FranLib y se
copia a cada addon con su tools/sync.py.

El marco que comparten las ventanas de los addons: el fondo y el botón de
cerrar de Blizzard, un título, que se arrastra y recuerda dónde se dejó, y
que se cierra con Escape. Lo de dentro lo pone cada addon.

  local f = ns.Panel.Create({
      name = "MiAddonVentana",     -- nombre global (Escape lo necesita)
      title = "Mi addon  0.1.0",
      width = 600, height = 400,
      settings = Storage.Settings, -- función que da la tabla donde guardar la posición
      pointKey = "point",          -- clave de esa tabla
      onShow = function() ... end, -- opcional
  })
  f:SetTitleText("Otro título")

Nace oculta: se muestra con f:Show() o f:SetShown(true).
]]

local _, ns = ...

local Panel = {}
ns.Panel = Panel

local TEMPLATE = "BasicFrameTemplateWithInset"
local TITLE_OFFSET_Y = -5

--------------------------------------------------------------------------------
-- Posición
--------------------------------------------------------------------------------
-- Se guarda como el punto de anclaje respecto a la pantalla, que es lo que
-- devuelve GetPoint() tras arrastrar: así vuelve a su sitio tras un /reload.

local function savePoint(f, spec)
    local point, _, relPoint, x, y = f:GetPoint()
    spec.settings()[spec.pointKey] = { point, relPoint, x, y }
end

local function restorePoint(f, spec)
    local p = spec.settings()[spec.pointKey]
    f:ClearAllPoints()
    if p then f:SetPoint(p[1], UIParent, p[2], p[3], p[4]) else f:SetPoint("CENTER") end
end

local function makeMovable(f, spec)
    f:SetMovable(true)
    f:EnableMouse(true)
    f:RegisterForDrag("LeftButton")
    f:SetScript("OnDragStart", f.StartMoving)
    f:SetScript("OnDragStop", function(self)
        self:StopMovingOrSizing()
        savePoint(self, spec)
    end)
    restorePoint(f, spec)
end

--------------------------------------------------------------------------------
-- Título
--------------------------------------------------------------------------------

-- La plantilla trae su propio texto de título; en clientes que no lo traen se
-- crea uno igual.
local function titleString(f)
    if f.TitleText then return f.TitleText end
    local title = f:CreateFontString(nil, "OVERLAY", "GameFontHighlight")
    title:SetPoint("TOP", 0, TITLE_OFFSET_Y)
    f.TitleText = title
    return title
end

local function setTitleText(self, text)
    titleString(self):SetText(text)
end

--------------------------------------------------------------------------------
-- Crear
--------------------------------------------------------------------------------

function Panel.Create(spec)
    local f = CreateFrame("Frame", spec.name, UIParent, TEMPLATE)
    f:SetSize(spec.width, spec.height)
    f:SetFrameStrata("DIALOG")
    f.SetTitleText = setTitleText
    makeMovable(f, spec)
    f:SetTitleText(spec.title or "")
    if spec.onShow then f:SetScript("OnShow", spec.onShow) end
    -- Las ventanas de esta lista se cierran con Escape.
    table.insert(UISpecialFrames, spec.name)
    f:Hide()
    return f
end
