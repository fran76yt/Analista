--[[
Textos del informe
==================

Cómo se escriben en la ventana los números, las duraciones, las fechas y los
niveles de los puntos de mejora, igual en la lista y en el detalle.
]]

local _, ns = ...
local Const, Util = ns.Const, ns.Util

local Format = {}
ns.Format = Format

-- 26549 -> "26.549", con el punto de miles del juego en español.
function Format.Number(n)
    local s = tostring(math.floor((n or 0) + 0.5))
    local sign, digits = s:match("^(-?)(%d+)$")
    if not digits then return s end
    return sign .. digits:reverse():gsub("(%d%d%d)", "%1."):reverse():gsub("^%.", "")
end

-- 26.5 -> "26,5 s"; 112 -> "1:52".
function Format.Duration(seconds)
    seconds = seconds or 0
    if seconds < 60 then return (("%.1f s"):format(seconds):gsub("%.", ",", 1):gsub(",0 s$", " s")) end
    local s = math.floor(seconds + 0.5)
    return ("%d:%02d"):format(math.floor(s / 60), s % 60)
end

-- "2026-11-24 22:02" -> "24/11 22:02".
function Format.Stamp(stamp)
    local _, m, d, hm = (stamp or ""):match("^(%d+)-(%d+)-(%d+) (%d+:%d+)$")
    if not m then return stamp or "" end
    return ("%s/%s %s"):format(d, m, hm)
end

local function byte(v)
    return math.floor(v * 255 + 0.5)
end

local function hex(color)
    return ("%02x%02x%02x"):format(byte(color[1]), byte(color[2]), byte(color[3]))
end

-- Texto en el color de un nivel ("bad", "warn"...).
function Format.InKind(kind, text)
    local k = Const.KINDS[kind] or Const.KINDS.info
    return Util.Colorize(hex(k.color), text)
end

-- Icono de un nivel, para meterlo en un texto.
function Format.KindIcon(kind)
    local k = Const.KINDS[kind] or Const.KINDS.info
    return Util.IconText(k.icon, Const.KIND_ICON_SIZE)
end

-- "3 por mejorar · 2 mejorables · 4 bien", solo con los que hay.
function Format.Counts(counts)
    local parts = {}
    for _, kind in ipairs(Const.KIND_ORDER) do
        local n = counts[kind] or 0
        if n > 0 and kind ~= "info" then
            parts[#parts + 1] = Format.InKind(kind, ("%d %s"):format(n, Const.KINDS[kind].label))
        end
    end
    return table.concat(parts, "  ·  ")
end
