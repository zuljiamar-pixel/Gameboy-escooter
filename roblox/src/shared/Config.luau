-- Scooter-Klau: alle Zahlen und Scooter an einem Ort.
-- Dieses Modul benutzt keine Roblox-Funktionen, damit es auch ausserhalb von
-- Roblox getestet werden kann (siehe roblox/tests). Farben sind {R, G, B}.

local Config = {}

-- Grundwerte ------------------------------------------------------------
Config.START_MONEY = 50
Config.PADS_PER_PLOT = 10
Config.WALK_SPEED = 20 -- normales Laufen
Config.RIDE_SPEED = 25 -- auf einem geklauten Scooter
Config.DRIVE_SPEED = 22 -- gekaufter Scooter fährt so schnell in die Garage
Config.STREET_SPEED = 7 -- Scooter auf der Strasse
Config.DECK_HEIGHT = 0.9 -- so viel höher steht man auf dem Scooter

Config.SPAWN_INTERVAL = 3.2 -- Sekunden zwischen neuen Scootern
Config.SELL_FACTOR = 0.5 -- Verkaufen gibt die Hälfte vom Preis zurück

Config.LOCK_DURATION = 45 -- Garage abgeschlossen (Sekunden)
Config.LOCK_COOLDOWN = 30 -- danach muss das Schloss so lange laden

Config.GLOVE_COOLDOWN = 1.2
Config.GLOVE_RANGE = 11
Config.GLOVE_PUSH = 75
Config.GLOVE_LIFT = 35

Config.RUSH_EVERY = 240 -- alle 4 Minuten Stosszeit
Config.RUSH_DURATION = 45
Config.RUSH_LUCK = 4 -- seltene Scooter 4x häufiger
Config.RUSH_SPAWN_FACTOR = 0.4 -- Spawn-Abstand während der Stosszeit

Config.REBIRTH_BASE = 500000
Config.REBIRTH_FACTOR = 3
Config.REBIRTH_BONUS = 0.5 -- +50 % Einkommen pro Rebirth

-- Seltenheiten -----------------------------------------------------------
Config.Rarities = {
	{ Name = "Gwöhnlich", Color = { 200, 200, 200 } },
	{ Name = "Ungwöhnlich", Color = { 90, 220, 110 } },
	{ Name = "Rar", Color = { 70, 160, 255 } },
	{ Name = "Episch", Color = { 185, 95, 255 } },
	{ Name = "Legendär", Color = { 255, 175, 40 } },
	{ Name = "Mythisch", Color = { 255, 60, 95 } },
	{ Name = "Geheim", Color = { 255, 255, 255 } },
}

-- Scooter ----------------------------------------------------------------
-- Price = Kaufpreis, Income = Franken pro Sekunde, Weight = wie oft er spawnt.
Config.Scooters = {
	{
		Id = "rostlaube",
		Name = "Rostlaube",
		Rarity = 1,
		Price = 25,
		Income = 1,
		Weight = 40,
		Body = { 150, 95, 60 },
		Accent = { 95, 90, 85 },
		Material = "CorrodedMetal",
	},
	{
		Id = "pendler",
		Name = "Pendler",
		Rarity = 1,
		Price = 75,
		Income = 3,
		Weight = 30,
		Body = { 225, 225, 230 },
		Accent = { 45, 45, 50 },
	},
	{
		Id = "stadtflitzer",
		Name = "Stadtflitzer",
		Rarity = 2,
		Price = 300,
		Income = 10,
		Weight = 18,
		Body = { 60, 200, 130 },
		Accent = { 240, 240, 240 },
	},
	{
		Id = "pizzakurier",
		Name = "Pizza-Kurier",
		Rarity = 2,
		Price = 650,
		Income = 20,
		Weight = 14,
		Body = { 220, 55, 40 },
		Accent = { 255, 210, 80 },
		Extra = "box",
	},
	{
		Id = "offroad",
		Name = "Offroad-Bock",
		Rarity = 3,
		Price = 2500,
		Income = 65,
		Weight = 8,
		Body = { 105, 125, 60 },
		Accent = { 230, 140, 30 },
		BigWheels = true,
	},
	{
		Id = "neonglider",
		Name = "Neon-Glider",
		Rarity = 3,
		Price = 5000,
		Income = 120,
		Weight = 6,
		Body = { 25, 25, 35 },
		Accent = { 0, 255, 240 },
		Neon = true,
	},
	{
		Id = "turbotrotti",
		Name = "Turbo-Trotti",
		Rarity = 4,
		Price = 18000,
		Income = 380,
		Weight = 3,
		Body = { 30, 90, 230 },
		Accent = { 255, 255, 255 },
		Neon = true,
	},
	{
		Id = "bergkoenig",
		Name = "Bergkönig",
		Rarity = 4,
		Price = 40000,
		Income = 750,
		Weight = 2,
		Body = { 235, 235, 235 },
		Accent = { 215, 30, 40 },
		BigWheels = true,
		Extra = "flag",
	},
	{
		Id = "blitz3000",
		Name = "Blitz 3000",
		Rarity = 5,
		Price = 150000,
		Income = 2200,
		Weight = 0.8,
		Body = { 20, 20, 25 },
		Accent = { 255, 230, 0 },
		Neon = true,
	},
	{
		Id = "goldflitzer",
		Name = "Goldflitzer",
		Rarity = 5,
		Price = 350000,
		Income = 4800,
		Weight = 0.5,
		Body = { 255, 200, 50 },
		Accent = { 60, 40, 10 },
		Material = "Foil",
	},
	{
		Id = "raketenroller",
		Name = "Raketen-Roller",
		Rarity = 6,
		Price = 1200000,
		Income = 14000,
		Weight = 0.15,
		Body = { 200, 200, 210 },
		Accent = { 255, 90, 20 },
		Extra = "rocket",
	},
	{
		Id = "wheeliekoenig",
		Name = "Wheelie-König",
		Rarity = 7,
		Price = 6000000,
		Income = 55000,
		Weight = 0.03,
		Body = { 120, 0, 200 },
		Accent = { 255, 215, 0 },
		Neon = true,
		Wheelie = true,
		Extra = "crown",
	},
}

-- Mutationen: machen einen Scooter wertvoller (Preis und Einkommen mal Mult).
-- Die seltenste zuerst, damit pickMutation sie zuerst prüft.
Config.Mutations = {
	{ Id = "regeboge", Name = "Regeboge", Mult = 10, Chance = 0.003, Color = { 255, 255, 255 }, Rainbow = true },
	{ Id = "diamant", Name = "Diamant", Mult = 5, Chance = 0.012, Color = { 150, 230, 255 } },
	{ Id = "gold", Name = "Gold", Mult = 2, Chance = 0.04, Color = { 255, 200, 40 } },
}

-- Nachschlagen -----------------------------------------------------------
local scooterById = {}
for index, def in Config.Scooters do
	def.Index = index
	scooterById[def.Id] = def
end

local mutationById = {}
for _, mut in Config.Mutations do
	mutationById[mut.Id] = mut
end

function Config.getScooter(id: string)
	return scooterById[id]
end

function Config.getMutation(id: string?)
	if id == nil then
		return nil
	end
	return mutationById[id]
end

function Config.mutationMult(mutationId: string?): number
	local mut = Config.getMutation(mutationId)
	return if mut then mut.Mult else 1
end

function Config.price(id: string, mutationId: string?): number
	return Config.getScooter(id).Price * Config.mutationMult(mutationId)
end

function Config.sellPrice(id: string, mutationId: string?): number
	return math.floor(Config.price(id, mutationId) * Config.SELL_FACTOR)
end

function Config.rebirthMult(rebirths: number): number
	return 1 + Config.REBIRTH_BONUS * rebirths
end

function Config.income(id: string, mutationId: string?, rebirths: number): number
	return Config.getScooter(id).Income * Config.mutationMult(mutationId) * Config.rebirthMult(rebirths)
end

function Config.rebirthCost(rebirths: number): number
	return Config.REBIRTH_BASE * Config.REBIRTH_FACTOR ^ rebirths
end

-- Wie lange der Akku hält, wenn man den Scooter klaut: je seltener, desto
-- kürzer. Wertvolle Scooter muss man also aus einer nahen Garage klauen.
function Config.batterySeconds(rarity: number): number
	return math.max(8, 22 - rarity * 2)
end

-- Zufall -----------------------------------------------------------------
-- rand() muss eine Zahl von 0 bis unter 1 liefern. luck > 1 macht Scooter ab
-- "Rar" häufiger (Stosszeit).
function Config.weightOf(def, luck: number): number
	if def.Rarity >= 3 then
		return def.Weight * luck
	end
	return def.Weight
end

function Config.pickScooter(rand: () -> number, luck: number): string
	local total = 0
	for _, def in Config.Scooters do
		total += Config.weightOf(def, luck)
	end
	local roll = rand() * total
	for _, def in Config.Scooters do
		roll -= Config.weightOf(def, luck)
		if roll < 0 then
			return def.Id
		end
	end
	return Config.Scooters[#Config.Scooters].Id
end

function Config.pickMutation(rand: () -> number, luck: number): string?
	for _, mut in Config.Mutations do
		if rand() < mut.Chance * luck then
			return mut.Id
		end
	end
	return nil
end

return Config
