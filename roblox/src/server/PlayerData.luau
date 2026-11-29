-- Speichert Geld, Rebirths und die Scooter in der Garage (DataStore).
-- Funktioniert nur in einem veröffentlichten Spiel, oder in Studio wenn
-- "Enable Studio Access to API Services" eingeschaltet ist. Sonst startet
-- man einfach jedes Mal neu, ohne Fehler.

local DataStoreService = game:GetService("DataStoreService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))

local PlayerData = {}

local store = nil
pcall(function()
	store = DataStoreService:GetDataStore("ScooterKlau_v1")
end)

local warned = false
local function warnOnce(message)
	if not warned then
		warned = true
		warn("[Scooter-Klau] Speichern geht nicht (in Studio normal): " .. tostring(message))
	end
end

local function defaultData()
	return { Money = Config.START_MONEY, Rebirths = 0, Scooters = {} }
end

local function key(player: Player): string
	return "spieler_" .. player.UserId
end

-- Gibt (daten, darfSpeichern) zurück. Wenn das Laden schiefgeht, darf nicht
-- gespeichert werden, sonst würde man echte Spielstände überschreiben.
function PlayerData.load(player: Player)
	if not store then
		warnOnce("kein DataStore")
		return defaultData(), false
	end
	local ok, result = pcall(function()
		return store:GetAsync(key(player))
	end)
	if not ok then
		warnOnce(result)
		return defaultData(), false
	end
	if type(result) ~= "table" then
		return defaultData(), true
	end

	local data = defaultData()
	if type(result.Money) == "number" and result.Money >= 0 then
		data.Money = result.Money
	end
	if type(result.Rebirths) == "number" and result.Rebirths >= 0 then
		data.Rebirths = math.floor(result.Rebirths)
	end
	if type(result.Scooters) == "table" then
		for _, s in result.Scooters do
			if type(s) == "table" and type(s.Id) == "string" and Config.getScooter(s.Id) then
				local mut = if type(s.Mut) == "string" and Config.getMutation(s.Mut) then s.Mut else nil
				table.insert(data.Scooters, { Id = s.Id, Mut = mut })
			end
			if #data.Scooters >= Config.PADS_PER_PLOT then
				break
			end
		end
	end
	return data, true
end

function PlayerData.save(player: Player, data)
	if not store then
		return
	end
	local ok, err = pcall(function()
		store:SetAsync(key(player), data)
	end)
	if not ok then
		warnOnce(err)
	end
end

return PlayerData
