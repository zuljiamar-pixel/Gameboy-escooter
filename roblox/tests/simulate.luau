-- Spielt Scooter-Klau im Nachbau-Roblox (roblox_mock.luau) durch:
-- beitreten, kaufen, Geld einsammeln, klauen, schubsen, Akku leer,
-- abschliessen, verkaufen, Rebirth, Stosszeit, speichern und laden.
--
-- Start (vom Repo-Ordner aus): luaurun run roblox/tests/simulate.luau

local Mock = requirePath("roblox_mock.luau")
local V3, CF = Mock.Vector3, Mock.CFrame

local ROOT = "roblox/src/"

local passed, failed = 0, 0
local function check(name, cond, detail)
	if cond then
		passed += 1
	else
		failed += 1
		print("FEHLER: " .. name .. (if detail ~= nil then " -> " .. tostring(detail) else ""))
	end
end

-- Spielaufbau wie in default.project.json -------------------------------
local shared = Mock.Instance.new("Folder")
shared.Name = "Shared"
shared.Parent = Mock.replicatedStorage
Mock.scriptInstance("ModuleScript", "Config", ROOT .. "shared/Config.luau", shared)
Mock.scriptInstance("ModuleScript", "Format", ROOT .. "shared/Format.luau", shared)

local server = Mock.Instance.new("Folder")
server.Name = "Server"
server.Parent = Mock.serverScriptService
for _, name in { "MapBuilder", "ScooterBuilder", "PlayerData" } do
	Mock.scriptInstance("ModuleScript", name, ROOT .. "server/" .. name .. ".luau", server)
end
local main = Mock.scriptInstance("Script", "Main", ROOT .. "server/Main.server.luau", server)

-- Helfer -------------------------------------------------------------------
local Config = Mock.makeEnv(nil).require(shared.Config)

local function scooterModels()
	return Mock.workspace.Map.Scooter:GetChildren()
end

local function findPrompt(model, name)
	return model.Root.PromptAttachment:FindFirstChild(name)
end

local function hrpOf(player)
	return player.Character.HumanoidRootPart
end

local function moveTo(player, position)
	hrpOf(player).CFrame = CF.new(position)
end

local function lastNotify(player)
	local list = Mock.clientEvents[player] or {}
	for i = #list, 1, -1 do
		if list[i].name == "Notify" then
			return list[i].args[1]
		end
	end
	return ""
end

local function plotOf(player)
	return Mock.workspace.Map:FindFirstChild("Garage" .. player:GetAttribute("PlotIndex"))
end

local function plotCenter(player)
	-- Boden-Teil der Garage = Mittelpunkt
	return plotOf(player).Boden.CFrame
end

local function modelsOwnedBy(player, state)
	local out = {}
	for _, m in scooterModels() do
		if m:GetAttribute("OwnerUserId") == player.UserId and (state == nil or m:GetAttribute("State") == state) then
			table.insert(out, m)
		end
	end
	return out
end

local function cheapestStreetScooter()
	local best, bestPrice = nil, math.huge
	for _, m in scooterModels() do
		if m:GetAttribute("State") == "Street" then
			local price = Config.price(m:GetAttribute("ScooterId"), m:GetAttribute("Mutation"))
			local prompt = findPrompt(m, "BuyPrompt")
			if prompt and price < bestPrice then
				best, bestPrice = m, price
			end
		end
	end
	return best, bestPrice
end

-- 1. Server starten --------------------------------------------------------
Mock.runScript(main)
Mock.advance(1)
check("Map gebaut", Mock.workspace:FindFirstChild("Map") ~= nil)
check("8 Garagen", Mock.workspace.Map:FindFirstChild("Garage8") ~= nil)
check("Scooter auf der Strasse", #scooterModels() >= 14, #scooterModels())
check("Remotes da", Mock.replicatedStorage:FindFirstChild("Remotes") ~= nil)

-- 2. Anna kommt -------------------------------------------------------------
local anna = Mock.addPlayer("Anna", 1001)
Mock.spawnCharacter(anna)
Mock.advance(0.5)
check("Anna hat Garage 1", anna:GetAttribute("PlotIndex") == 1, anna:GetAttribute("PlotIndex"))
check("Startgeld", anna:GetAttribute("Money") == Config.START_MONEY, anna:GetAttribute("Money"))
check("leaderstats", anna.leaderstats["Gäld"].Value == Config.START_MONEY)
check("Schubser im Rucksack", anna.Backpack:FindFirstChild("Schubser") ~= nil)
check("Laufgeschwindigkeit", anna.Character.Humanoid.WalkSpeed == Config.WALK_SPEED)
local spawnDist = (hrpOf(anna).Position - plotCenter(anna).Position).Magnitude
check("Anna steht in ihrer Garage", spawnDist < 30, spawnDist)
check("Schild zeigt Anna", string.find(plotOf(anna).Schild.SurfaceGui.TextLabel.Text, "Anna") ~= nil)

-- Annas Bildschirm (Client-Skript)
Mock.players.LocalPlayer = anna
local client = Mock.scriptInstance("LocalScript", "Client", ROOT .. "client/Client.client.luau", nil)
Mock.runScript(client)
Mock.advance(0.2)
local ui = anna.PlayerGui:FindFirstChild("ScooterKlauUI")
check("UI erstellt", ui ~= nil)

-- 3. Anna kauft den billigsten Scooter -------------------------------------
local bought, price = cheapestStreetScooter()
check("billiger Scooter gefunden", bought ~= nil and price <= Config.START_MONEY, price)
moveTo(anna, bought.Root.Position)
findPrompt(bought, "BuyPrompt").Triggered:Fire(anna)
check("Geld abgezogen", anna:GetAttribute("Money") == Config.START_MONEY - price, anna:GetAttribute("Money"))
check("Kaufmeldung", string.find(lastNotify(anna), "Kauft") ~= nil, lastNotify(anna))
check("Kaufprompt weg", findPrompt(bought, "BuyPrompt") == nil)
check("fährt", bought:GetAttribute("State") == "Moving")
Mock.advance(25)
check("parkiert", bought:GetAttribute("State") == "Parked", bought:GetAttribute("State"))
local padDist = (bought.Root.Position - plotCenter(anna).Position).Magnitude
check("steht in Annas Garage", padDist < 35, padDist)
check("Einkommen angezeigt", anna:GetAttribute("Income") > 0, anna:GetAttribute("Income"))

-- Prompts auf Annas Bildschirm: eigener Scooter -> verkaufen, nicht klauen
check("eigenen nicht klauen", findPrompt(bought, "StealPrompt").Enabled == false)
check("eigenen verkaufen", findPrompt(bought, "SellPrompt").Enabled == true)

-- Nochmals kaufen ohne Geld
local expensive
for _, m in scooterModels() do
	if m:GetAttribute("State") == "Street" and Config.price(m:GetAttribute("ScooterId"), m:GetAttribute("Mutation")) > 1000 then
		expensive = m
		break
	end
end
if expensive then
	local before = anna:GetAttribute("Money")
	findPrompt(expensive, "BuyPrompt").Triggered:Fire(anna)
	check("zu teuer", anna:GetAttribute("Money") == before and string.find(lastNotify(anna), "gnueg") ~= nil, lastNotify(anna))
end

-- 4. Geld einsammeln ----------------------------------------------------------
Mock.advance(5)
local moneyBefore = anna:GetAttribute("Money")
local kasse
for _, part in plotOf(anna):GetChildren() do
	if part.Name == "Kasse" and part.BillboardGui.TextLabel.Text ~= "" then
		kasse = part
	end
end
check("Kasse zeigt Geld", kasse ~= nil)
if kasse then
	kasse.Touched:Fire(hrpOf(anna))
	check("Geld eingesammelt", anna:GetAttribute("Money") >= moneyBefore + 4, anna:GetAttribute("Money") - moneyBefore)
	check("Kasse leer", kasse.BillboardGui.TextLabel.Text == "")
	Mock.advance(0.1)
	check("UI zeigt Geld", string.find(ui.Frame.TextLabel.Text, "Fr.") ~= nil)
end

-- 5. Ben kommt und klaut ----------------------------------------------------------
local ben = Mock.addPlayer("Ben", 1002)
Mock.spawnCharacter(ben)
Mock.advance(0.5)
check("Ben hat Garage 2", ben:GetAttribute("PlotIndex") == 2)

moveTo(ben, bought.Root.Position + V3.new(2, 3, 0))
findPrompt(bought, "StealPrompt").Triggered:Fire(ben)
check("Ben fährt", ben:GetAttribute("Carrying") ~= nil)
check("Ben schneller", ben.Character.Humanoid.WalkSpeed == Config.RIDE_SPEED)
check("Ben höher", ben.Character.Humanoid.HipHeight > 2)
check("Anna gewarnt", string.find(lastNotify(anna), "klaut") ~= nil, lastNotify(anna))
check("Prompts weg beim Klauen", findPrompt(bought, "StealPrompt") == nil)
check("unter Bens Füssen", bought.Root.Position.Y < hrpOf(ben).Position.Y - 2)
Mock.advance(2)
check("Akku sinkt", ben:GetAttribute("Battery") < 1, ben:GetAttribute("Battery"))

moveTo(ben, plotCenter(ben).Position + V3.new(0, 3, 0))
Mock.advance(0.1)
check("abgeliefert", ben:GetAttribute("Carrying") == nil)
check("gehört jetzt Ben", bought:GetAttribute("OwnerUserId") == ben.UserId)
check("parkiert bei Ben", bought:GetAttribute("State") == "Parked")
check("Ben normal gross", ben.Character.Humanoid.HipHeight == 2)
check("Ben normal schnell", ben.Character.Humanoid.WalkSpeed == Config.WALK_SPEED)
check("Anna hat ihn verloren", #modelsOwnedBy(anna) == 0)
check("Anna sieht jetzt Klaue", findPrompt(bought, "StealPrompt").Enabled == true)
check("Anna sieht kein Verchaufe", findPrompt(bought, "SellPrompt").Enabled == false)

-- 6. Anna klaut zurück, Ben schubst ------------------------------------------
moveTo(anna, bought.Root.Position + V3.new(0, 3, 2))
findPrompt(bought, "StealPrompt").Triggered:Fire(anna)
check("Anna fährt", anna:GetAttribute("Carrying") ~= nil)
local annaPos = hrpOf(anna).Position
hrpOf(ben).CFrame = CF.lookAt(annaPos + V3.new(0, 0, -5), annaPos)
ben.Backpack.Schubser.Activated:Fire()
check("Anna runtergeschubst", anna:GetAttribute("Carrying") == nil)
check("Scooter wieder bei Ben", bought:GetAttribute("State") == "Parked" and bought:GetAttribute("OwnerUserId") == ben.UserId)
check("Anna fliegt (PlatformStand)", anna.Character.Humanoid.PlatformStand == true)
check("Anna wieder normal schnell", anna.Character.Humanoid.WalkSpeed == Config.WALK_SPEED)
Mock.advance(1.2)
check("Anna steht wieder auf", anna.Character.Humanoid.PlatformStand == false)

-- Cooldown: sofort nochmals schubsen geht nicht
local eventsBefore = #(Mock.clientEvents[anna] or {})
ben.Backpack.Schubser.Activated:Fire()
check("Schubser hat Cooldown", #(Mock.clientEvents[anna] or {}) == eventsBefore)

-- 7. Akku leer --------------------------------------------------------------------
moveTo(anna, bought.Root.Position + V3.new(0, 3, 2))
findPrompt(bought, "StealPrompt").Triggered:Fire(anna)
check("Anna fährt wieder", anna:GetAttribute("Carrying") ~= nil)
Mock.advance(Config.batterySeconds(Config.getScooter(bought:GetAttribute("ScooterId")).Rarity) + 1)
check("Akku leer -> weg", anna:GetAttribute("Carrying") == nil)
check("Akku-Meldung", string.find(lastNotify(anna), "Akku") ~= nil, lastNotify(anna))
check("wieder bei Ben", bought:GetAttribute("State") == "Parked" and bought:GetAttribute("OwnerUserId") == ben.UserId)

-- 8. Ben schliesst ab -------------------------------------------------------------
plotOf(ben).Schloss.Touched:Fire(hrpOf(ben))
Mock.advance(0.3)
local benGate = plotOf(ben).Tor
check("Tor zu", benGate:GetAttribute("Locked") == true)
check("Tor für Anna fest", benGate.CanCollide == true)
check("Annas eigenes Tor offen", plotOf(anna).Tor.CanCollide == false)
moveTo(anna, bought.Root.Position + V3.new(0, 3, 2))
findPrompt(bought, "StealPrompt").Triggered:Fire(anna)
check("Klauen geht nicht", anna:GetAttribute("Carrying") == nil and string.find(lastNotify(anna), "abgschlosse") ~= nil, lastNotify(anna))
Mock.advance(0.3)
local insideBen = plotCenter(ben):PointToObjectSpace(hrpOf(anna).Position)
check("Anna rausgeworfen", math.abs(insideBen.Z) > 30 or math.abs(insideBen.X) > 28, insideBen)
check("Schloss-Text", string.find(plotOf(ben).Schloss.BillboardGui.TextLabel.Text, "Gschlosse") ~= nil)
Mock.advance(Config.LOCK_DURATION)
check("Tor wieder offen", benGate:GetAttribute("Locked") == false and benGate.CanCollide == false)
check("Schloss lädt", string.find(plotOf(ben).Schloss.BillboardGui.TextLabel.Text, "lädt") ~= nil)
plotOf(ben).Schloss.Touched:Fire(hrpOf(ben))
Mock.advance(0.3)
check("Abschliessen während Laden geht nicht", benGate:GetAttribute("Locked") == false)

-- 9. Ben verkauft -------------------------------------------------------------------
local benMoney = ben:GetAttribute("Money")
local sellValue = Config.sellPrice(bought:GetAttribute("ScooterId"), bought:GetAttribute("Mutation"))
findPrompt(bought, "SellPrompt").Triggered:Fire(ben)
check("verkauft", ben:GetAttribute("Money") == benMoney + sellValue, ben:GetAttribute("Money") - benMoney)
check("Modell weg", bought.Parent == nil)

-- 10. Clara hat einen Spielstand und macht Rebirth ----------------------------------
Mock.dataStore["spieler_1003"] = {
	Money = 600000,
	Rebirths = 0,
	Scooters = { { Id = "neonglider", Mut = "gold" }, { Id = "gibtsnicht" }, { Id = "pendler" } },
}
local clara = Mock.addPlayer("Clara", 1003)
Mock.spawnCharacter(clara)
Mock.advance(1.5)
check("Clara Geld geladen", clara:GetAttribute("Money") >= 600000, clara:GetAttribute("Money"))
check("Clara Scooter geladen", #modelsOwnedBy(clara, "Parked") == 2, #modelsOwnedBy(clara, "Parked"))
local claraIncome = clara:GetAttribute("Income")
check("Gold zählt doppelt", claraIncome == 120 * 2 + 3, claraIncome)

Mock.replicatedStorage.Remotes.Rebirth.OnServerEvent:Fire(anna)
check("Anna kann kein Rebirth", anna:GetAttribute("Rebirths") == 0 and string.find(lastNotify(anna), "Rebirth") ~= nil)
Mock.replicatedStorage.Remotes.Rebirth.OnServerEvent:Fire(clara)
check("Clara Rebirth", clara:GetAttribute("Rebirths") == 1)
check("Clara Geld zurück", clara:GetAttribute("Money") == Config.START_MONEY)
check("Clara Scooter weg", #modelsOwnedBy(clara) == 0)
check("Rebirth-Kosten steigen", clara:GetAttribute("RebirthCost") == Config.rebirthCost(1))

-- 11. Stosszeit ------------------------------------------------------------------
local lamp = Mock.workspace.Map:FindFirstChild("Lampe")
local normalColor = lamp.Color
Mock.advance(Config.RUSH_EVERY - Mock.clock + 2)
check("Stosszeit aktiv", Mock.replicatedStorage:GetAttribute("RushUntil") > Mock.clock)
check("Lampen rot", lamp.Color.R > lamp.Color.G, lamp.Color.G)
local rushSeen = false
for _, e in Mock.clientEvents[anna] do
	if e.name == "Notify" and string.find(e.args[1], "STOSSZYT") then
		rushSeen = true
	end
end
check("Stosszeit-Meldung", rushSeen)
Mock.advance(0.2)
check("UI Stosszeit-Banner", ui:FindFirstChild("TextLabel") ~= nil)
Mock.advance(Config.RUSH_DURATION + 1)
check("Lampen normal", lamp.Color.R == normalColor.R and lamp.Color.G == normalColor.G)
check("Strasse läuft weiter", #scooterModels() > 5 and #scooterModels() < 80, #scooterModels())

-- 12. Dieb verlässt das Spiel mit Scooter ----------------------------------------
-- Clara wartet, bis ein Scooter kommt, den sie mit dem Startgeld zahlen kann.
local cheap, cheapPrice = cheapestStreetScooter()
for _ = 1, 120 do
	if cheapPrice <= clara:GetAttribute("Money") then
		break
	end
	Mock.advance(1)
	cheap, cheapPrice = cheapestStreetScooter()
end
check("Clara findet bezahlbaren Scooter", cheapPrice <= clara:GetAttribute("Money"), cheapPrice)
moveTo(clara, cheap.Root.Position)
findPrompt(cheap, "BuyPrompt").Triggered:Fire(clara)
Mock.advance(25)
check("Clara hat wieder einen", cheap:GetAttribute("State") == "Parked" and cheap:GetAttribute("OwnerUserId") == clara.UserId)
moveTo(ben, cheap.Root.Position + V3.new(0, 3, 2))
findPrompt(cheap, "StealPrompt").Triggered:Fire(ben)
check("Ben klaut von Clara", ben:GetAttribute("Carrying") ~= nil)
Mock.removePlayer(ben)
Mock.advance(0.2)
check("Scooter zurück bei Clara", cheap:GetAttribute("State") == "Parked" and cheap:GetAttribute("OwnerUserId") == clara.UserId)
check("Bens Garage frei", plotOf(clara) ~= nil and Mock.workspace.Map.Garage2.Schild.SurfaceGui.TextLabel.Text == "Frei")

-- 13. Besitzer geht, Dieb bringt ihn trotzdem heim ---------------------------------
moveTo(anna, cheap.Root.Position + V3.new(0, 3, 2))
findPrompt(cheap, "StealPrompt").Triggered:Fire(anna)
check("Anna klaut von Clara", anna:GetAttribute("Carrying") ~= nil)
Mock.removePlayer(clara)
Mock.advance(0.2)
check("gespeichert ohne geklauten", Mock.dataStore["spieler_1003"] ~= nil and #Mock.dataStore["spieler_1003"].Scooters == 0)
moveTo(anna, plotCenter(anna).Position + V3.new(0, 3, 0))
Mock.advance(0.1)
check("Anna bringt ihn heim", cheap:GetAttribute("State") == "Parked" and cheap:GetAttribute("OwnerUserId") == anna.UserId)

-- 14. Speichern und wieder laden ---------------------------------------------------
local annaMoney = math.floor(anna:GetAttribute("Money"))
Mock.removePlayer(anna)
Mock.advance(0.2)
local saved = Mock.dataStore["spieler_1001"]
check("Anna gespeichert", saved ~= nil and saved.Money == annaMoney and #saved.Scooters == 1)
check("Annas Scooter weg vom Server", cheap.Parent == nil)
local anna2 = Mock.addPlayer("Anna", 1001)
Mock.spawnCharacter(anna2)
Mock.advance(0.5)
check("Anna wieder da mit Geld", anna2:GetAttribute("Money") == annaMoney)
check("Anna wieder da mit Scooter", #modelsOwnedBy(anna2, "Parked") == 1)

-- 15. Server schliesst --------------------------------------------------------------
Mock.close()
Mock.advance(0.1)

-- Ergebnis ------------------------------------------------------------------------
check("keine Skriptfehler", #Mock.errors == 0, #Mock.errors)
print(string.format("%d Prüfungen ok, %d Fehler", passed, failed))
if failed > 0 then
	error("Simulation fehlgeschlagen")
end
