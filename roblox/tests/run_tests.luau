-- Tests für die Teile ohne Roblox (Config und Format).
-- Start: luaurun run roblox/tests/run_tests.luau  (siehe roblox/README.md)
-- requirePath lädt eine Datei relativ zu diesem Ordner.

local Config = requirePath("../src/shared/Config.luau")
local Format = requirePath("../src/shared/Format.luau")

local passed, failed = 0, 0
local function check(name: string, cond: boolean, detail: any?)
	if cond then
		passed += 1
	else
		failed += 1
		print("FEHLER: " .. name .. (if detail ~= nil then " -> " .. tostring(detail) else ""))
	end
end
local function eq(name: string, got: any, want: any)
	check(name, got == want, "bekommen " .. tostring(got) .. ", erwartet " .. tostring(want))
end

-- Format ---------------------------------------------------------------
eq("money 0", Format.money(0), "Fr. 0")
eq("money 123", Format.money(123), "Fr. 123")
eq("money 1234", Format.money(1234), "Fr. 1'234")
eq("money 100000", Format.money(100000), "Fr. 100'000")
eq("money 999999", Format.money(999999), "Fr. 999'999")
eq("money 12.7 abgerundet", Format.money(12.7), "Fr. 12")
eq("money negativ", Format.money(-1234), "Fr. -1'234")
eq("money 1 Mio", Format.money(1e6), "Fr. 1 Mio.")
eq("money 1.5 Mio", Format.money(1.5e6), "Fr. 1.5 Mio.")
eq("money 2 Mrd", Format.money(2e9), "Fr. 2 Mrd.")
eq("money 3.4 Bio", Format.money(3.4e12), "Fr. 3.4 Bio.")
eq("time 5", Format.time(5), "5s")
eq("time 0.2", Format.time(0.2), "1s")
eq("time 65", Format.time(65), "1:05")
eq("time negativ", Format.time(-3), "0s")

-- Config: Daten ----------------------------------------------------------
local seen = {}
local lastPrice, lastIncome = 0, 0
for i, def in Config.Scooters do
	check("eindeutige Id " .. def.Id, not seen[def.Id])
	seen[def.Id] = true
	check("Seltenheit gültig " .. def.Id, Config.Rarities[def.Rarity] ~= nil)
	check("Preis steigt " .. def.Id, def.Price > lastPrice)
	check("Einkommen steigt " .. def.Id, def.Income > lastIncome)
	lastPrice, lastIncome = def.Price, def.Income
	local payback = def.Price / def.Income
	check("Amortisation 20-120s " .. def.Id, payback >= 20 and payback <= 120, payback)
	eq("getScooter " .. def.Id, Config.getScooter(def.Id), def)
	eq("Index " .. def.Id, def.Index, i)
	check("Farben " .. def.Id, #def.Body == 3 and #def.Accent == 3)
end
eq("unbekannter Scooter", Config.getScooter("gibtsnicht"), nil)
eq("keine Mutation", Config.getMutation(nil), nil)
eq("Gold Mutation", Config.getMutation("gold").Mult, 2)

-- Config: Rechnen --------------------------------------------------------
eq("Preis normal", Config.price("pendler", nil), 75)
eq("Preis Gold", Config.price("pendler", "gold"), 150)
eq("Verkauf", Config.sellPrice("pendler", nil), 37)
eq("Einkommen", Config.income("stadtflitzer", nil, 0), 10)
eq("Einkommen Diamant + 2 Rebirths", Config.income("stadtflitzer", "diamant", 2), 10 * 5 * 2)
eq("Rebirth 0", Config.rebirthCost(0), 500000)
eq("Rebirth 2", Config.rebirthCost(2), 4500000)
eq("Akku gewöhnlich", Config.batterySeconds(1), 20)
eq("Akku geheim", Config.batterySeconds(7), 8)

-- Config: Zufall ---------------------------------------------------------
eq("pick rand=0", Config.pickScooter(function()
	return 0
end, 1), "rostlaube")
eq("pick rand~1", Config.pickScooter(function()
	return 0.9999999
end, 1), "wheeliekoenig")
eq("Mutation rand=0", Config.pickMutation(function()
	return 0
end, 1), "regeboge")
eq("Mutation rand=0.5", Config.pickMutation(function()
	return 0.5
end, 1), nil)

-- Einfacher Zufallsgenerator, damit die Tests immer gleich laufen.
local function makeRng(seed: number)
	local state = seed
	return function()
		state = (state * 1103515245 + 12345) % 2147483648
		return state / 2147483648
	end
end

local function rareShare(luck: number): number
	local rng = makeRng(42)
	local rare = 0
	local n = 50000
	for _ = 1, n do
		local def = Config.getScooter(Config.pickScooter(rng, luck))
		if def.Rarity >= 3 then
			rare += 1
		end
	end
	return rare / n
end
local normal = rareShare(1)
local rush = rareShare(Config.RUSH_LUCK)
check("Seltene sind selten", normal > 0.05 and normal < 0.25, normal)
check("Stosszeit bringt mehr Seltene", rush > normal * 2, rush)

local total = 0
for _, def in Config.Scooters do
	total += def.Weight
end
local secret = Config.Scooters[#Config.Scooters]
local perSpawn = secret.Weight / total
local minutes = 1 / perSpawn * Config.SPAWN_INTERVAL / 60
print(string.format("Info: seltene Scooter %.1f %% (Stosszeit %.1f %%)", normal * 100, rush * 100))
print(string.format("Info: Wheelie-König kommt im Schnitt alle %.0f Minuten", minutes))
check("Geheimer Scooter nicht zu häufig", minutes > 60, minutes)

print(string.format("%d Tests ok, %d Fehler", passed, failed))
if failed > 0 then
	error("Tests fehlgeschlagen")
end
