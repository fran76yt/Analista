--[[
Talentos del personaje (API del juego)
======================================

Forever no usa los talentos de Classic (GetTalentInfo por pestañas): usa el
árbol moderno, el de C_ClassTalents y C_Traits. Un talento es un nodo del
árbol con los rangos que se le han puesto, y su entrada activa lleva a una
"definición" con el ID del hechizo del talento. Ese ID es lo que se guarda:
no depende del idioma, y el registro de combate y las rotaciones también
hablan en IDs.

  TalentsApi.Read()        { { id, rank, max, name }, ... } o nil si el
                           cliente no tiene esta API o aún no ha cargado
                           los talentos
  TalentsApi.PlayerGUID()  el mismo GUID que sale en el registro de combate

Es el único archivo del addon que llama a esta parte de la API: si Blizzard
la cambia, solo hay que tocar aquí.
]]

local _, ns = ...
local Api = ns.Api

local TalentsApi = {}
ns.TalentsApi = TalentsApi

-- Rangos que ha puesto el jugador. Los nodos que da el juego solos (los de
-- base de la clase) tienen activeRank pero no ranksPurchased: no son una
-- elección y no se apuntan. Si el cliente no trae ranksPurchased, se usa
-- activeRank.
local function chosenRank(node)
    if node.ranksPurchased ~= nil then return node.ranksPurchased end
    return node.activeRank or 0
end

local function talentOf(configID, node)
    local rank = chosenRank(node)
    if rank <= 0 or not node.activeEntry then return nil end
    local entry = C_Traits.GetEntryInfo(configID, node.activeEntry.entryID)
    local definition = entry and entry.definitionID and C_Traits.GetDefinitionInfo(entry.definitionID)
    local id = definition and (definition.spellID or definition.overriddenSpellID)
    if not id then return nil end
    return { id = id, rank = rank, max = node.maxRanks or rank, name = Api.SpellName(id) or tostring(id) }
end

local function readTree(configID, treeID, out)
    for _, nodeID in ipairs(C_Traits.GetTreeNodes(treeID) or {}) do
        local node = C_Traits.GetNodeInfo(configID, nodeID)
        local talent = node and talentOf(configID, node)
        if talent then out[#out + 1] = talent end
    end
end

local function read()
    if not (C_ClassTalents and C_ClassTalents.GetActiveConfigID and C_Traits) then return nil end
    local configID = C_ClassTalents.GetActiveConfigID()
    local config = configID and C_Traits.GetConfigInfo(configID)
    if not (config and config.treeIDs) then return nil end
    local talents = {}
    for _, treeID in ipairs(config.treeIDs) do readTree(configID, treeID, talents) end
    return talents
end

-- Nunca da un error de Lua: los talentos son un extra del análisis y no
-- deben romper nada si la API cambia o aún no está lista.
function TalentsApi.Read()
    local ok, talents = pcall(read)
    if ok then return talents end
    return nil
end

function TalentsApi.PlayerGUID()
    return UnitGUID and UnitGUID("player")
end
