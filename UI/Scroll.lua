--[[
Zona con desplazamiento
=======================

La lista de jefes y el detalle de una pelea pueden no caber en la ventana:
los dos van dentro de un ScrollFrame de Blizzard con su barra. Esto lo crea
y da el marco de dentro (content), donde se ponen las filas; al terminar de
ponerlas se dice cuánto ocupan con SetContentHeight.

  local scroll = ns.Scroll.Create(parent, width, height)
  scroll.content          -- donde van las filas
  scroll:SetContentHeight(h)
  scroll:ToTop()
]]

local _, ns = ...
local W = ns.Const.WINDOW

local Scroll = {}
ns.Scroll = Scroll

local methods = {}

function methods:SetContentHeight(h)
    self.content:SetHeight(math.max(h, 1))
end

function methods:ToTop()
    if self.frame.SetVerticalScroll then self.frame:SetVerticalScroll(0) end
end

-- La plantilla de Blizzard pone la barra fuera del ScrollFrame, pegada a su
-- borde derecho. Por eso el marco se hace más estrecho que el hueco pedido:
-- así la barra cae dentro de "width" y no tapa lo que haya a la derecha (el
-- resumen del jefe, al lado de la lista) ni se sale de la ventana.
function Scroll.Create(parent, width, height)
    local inner = width - W.SCROLLBAR
    local frame = CreateFrame("ScrollFrame", nil, parent, "UIPanelScrollFrameTemplate")
    frame:SetSize(inner, height)
    local content = CreateFrame("Frame", nil, frame)
    content:SetSize(inner, 1)
    frame:SetScrollChild(content)
    local scroll = { frame = frame, content = content, width = inner }
    for name, fn in pairs(methods) do scroll[name] = fn end
    return scroll
end
