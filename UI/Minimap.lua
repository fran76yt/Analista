--[[
Botón del minimapa de Analista
==================================

El botón de FranLib (Libs/FranLib/MinimapButton.lua) con lo propio de este
addon:
  clic                abrir o cerrar el informe
  arrastrar           moverlo alrededor del minimapa
  /analista minimapa  ocultarlo o volver a mostrarlo
]]

local _, ns = ...

ns.Minimap = ns.MinimapButton.Create({
    settings = ns.Storage.Minimap,
    tooltip = {
        ns.Const.TITLE,
        "Clic: puntos de mejora de cada jefe",
        "Arrastrar: mover este botón",
        "/analista minimapa: ocultarlo",
    },
    -- La ventana se busca en ns al hacer clic, no al cargar.
    onClick = {
        LeftButton = function() ns.ReportWindow.Toggle() end,
    },
})
