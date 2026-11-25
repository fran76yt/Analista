--[[
Comandos de chat
================

  /analista            abrir o cerrar el informe (también /analista)
  /analista minimapa   ocultar o mostrar el botón del minimapa
  /analista errores    errores de Lua apuntados (con un número, uno entero;
                       con borrar, vacía la lista)
  /analista ayuda      versión, de cuándo es el informe y lista de comandos
                       (también con cualquier otro texto)

Cada subcomando es una función en la tabla "commands", que recibe el texto
que va detrás: añadir uno nuevo es añadir una entrada.
]]

local _, ns = ...
local Const, Util, Api, Report, Format = ns.Const, ns.Util, ns.Api, ns.Report, ns.Format

local commands = {}

function commands.minimapa()
    local shown = ns.Minimap:ToggleShown()
    Util.Print(shown and "botón del minimapa visible." or "botón del minimapa oculto. /analista minimapa para recuperarlo.")
end

function commands.errores(arg)
    ns.ErrorLog.Command(arg)
end

local function reportLine()
    if not Report.Available() then return "aún no hay informe: " .. Const.ANALYZER_HINT .. "." end
    local runs = #Report.Runs()
    return ("informe del %s, con %d %s de este personaje."):format(
        Format.Stamp(Report.Generated()), runs, runs == 1 and "visita" or "visitas")
end

function commands.ayuda()
    Util.Print("versión %s; %s", Api.AddOnVersion(), reportLine())
    print("  /analista  -  puntos de mejora de cada jefe")
    print("  /analista minimapa  -  ocultar o mostrar el botón del minimapa")
    print("  /analista errores  -  errores de Lua apuntados (con un número, uno entero; borrar, vaciar la lista)")
    print("  /analista ayuda  -  esta ayuda")
end

-- Sin argumentos: la ventana, lo que más se usa.
commands[""] = function() ns.ReportWindow.Toggle() end

local Commands = {}
ns.Commands = Commands

-- Ejecuta el subcomando escrito tras /analista, pasándole el resto del texto.
-- Un subcomando desconocido muestra la ayuda.
function Commands.Run(msg)
    local name, rest = (msg or ""):match("^%s*(%S*)%s*(.-)%s*$")
    local run = commands[name:lower()] or commands.ayuda
    run(rest)
end

-- WoW registra comandos con la convención SLASH_<NOMBRE>1 + SlashCmdList.<NOMBRE>.
SLASH_ANALISTA1 = "/analista"
SlashCmdList.ANALISTA = Commands.Run
