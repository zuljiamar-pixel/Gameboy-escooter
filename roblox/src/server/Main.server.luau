-- Scooter-Klau: Hauptskript auf dem Server.
--
-- Ablauf:
--   * Auf der Strasse fahren Scooter vorbei. Man kauft sie (E), dann fahren
--     sie selber in die eigene Garage und verdienen dort Geld.
--   * Das Geld sammelt sich bei der gelben Kasse vor jedem Parkplatz.
--   * Scooter von anderen kann man klauen: dann FÄHRT man darauf zurück in
--     die eigene Garage, bevor der Akku leer ist. Mit dem Schubser kann man
--     Diebe vom Scooter stossen.
--   * Der grüne Knopf schliesst die eigene Garage für kurze Zeit ab.

local CollectionService = game:GetService("CollectionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("Config"))
local Format = require(Shared:WaitForChild("Format"))
local MapBuilder = require(script.Parent:WaitForChild("MapBuilder"))
local ScooterBuilder = require(script.Parent:WaitForChild("ScooterBuilder"))
local PlayerData = require(script.Parent:WaitForChild("PlayerData"))

local function now(): number
	return workspace:GetServerTimeNow()
end

-- Remotes ----------------------------------------------------------------
local remotes = Instance.new("Folder")
remotes.Name = "Remotes"
local function makeRemote(name)
	local r = Instance.new("RemoteEvent")
	r.Name = name
	r.Parent = remotes
	return r
end
local NotifyRemote = makeRemote("Notify")
local KnockbackRemote = makeRemote("Knockback")
local PopupRemote = makeRemote("Popup")
local RebirthRemote = makeRemote("Rebirth")
remotes.Parent = ReplicatedStorage

ReplicatedStorage:SetAttribute("RushUntil", 0)

-- Zustand ----------------------------------------------------------------
local map = MapBuilder.build()
local plots = map.Plots
local rng = Random.new()
local function rand(): number
	return rng:NextNumber()
end

local money = {} -- [Player] = Zahl
local rebirths = {} -- [Player] = Zahl
local canSave = {} -- [Player] = true, wenn das Laden geklappt hat
local playerPlot = {} -- [Player] = plot
local carrying = {} -- [Player] = Infos zum geklauten Scooter
local lastGlove = {} -- [Player] = Zeit
local streetScooters = {} -- Liste von Scooter-Einträgen

local function notify(player: Player, text: string, kind: string?)
	NotifyRemote:FireClient(player, text, kind or "info")
end

local function notifyAll(text: string, kind: string?)
	NotifyRemote:FireAllClients(text, kind or "info")
end

local function isRush(): boolean
	return now() < (ReplicatedStorage:GetAttribute("RushUntil") or 0)
end

local function isLocked(plot): boolean
	return now() < plot.LockedUntil
end

local function setMoney(player: Player, value: number)
	money[player] = value
	player:SetAttribute("Money", value)
	local stats = player:FindFirstChild("leaderstats")
	local cash = stats and stats:FindFirstChild("Gäld")
	if cash then
		cash.Value = math.floor(value)
	end
end

local function addMoney(player: Player, delta: number)
	setMoney(player, (money[player] or 0) + delta)
end

local function setRebirths(player: Player, value: number)
	rebirths[player] = value
	player:SetAttribute("Rebirths", value)
	player:SetAttribute("RebirthCost", Config.rebirthCost(value))
	local stats = player:FindFirstChild("leaderstats")
	local rb = stats and stats:FindFirstChild("Rebirths")
	if rb then
		rb.Value = value
	end
end

local function getCharacterParts(player: Player)
	local character = player.Character
	if not character then
		return nil
	end
	local hrp = character:FindFirstChild("HumanoidRootPart")
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	if not hrp or not humanoid or humanoid.Health <= 0 then
		return nil
	end
	return character, hrp, humanoid
end

-- Scooter-Einträge ---------------------------------------------------------
-- Ein Eintrag (rec) hält das Modell und den Zustand eines Scooters:
--   State = "Street" | "Moving" | "Parked" | "Carried" | "Gone"
--   Plot, PadIndex = wo er parkiert ist (beim Klauen: woher er kommt)

local function freePad(plot): number?
	for i, pad in plot.Pads do
		if pad.Scooter == nil and pad.Reserved == nil then
			return i
		end
	end
	return nil
end

local function countScooters(plot): number
	local n = 0
	for _, pad in plot.Pads do
		if pad.Scooter or pad.Reserved then
			n += 1
		end
	end
	return n
end

local function clearPrompts(rec)
	for _, child in rec.PromptAttachment:GetChildren() do
		if child:IsA("ProximityPrompt") then
			child:Destroy()
		end
	end
end

local function makePrompt(name: string, action: string, object: string, hold: number)
	local prompt = Instance.new("ProximityPrompt")
	prompt.Name = name
	prompt.ActionText = action
	prompt.ObjectText = object
	prompt.HoldDuration = hold
	prompt.MaxActivationDistance = 9
	prompt.RequiresLineOfSight = false
	prompt.Style = Enum.ProximityPromptStyle.Default
	return prompt
end

local function destroyRec(rec)
	if rec.State == "Gone" then
		return
	end
	rec.State = "Gone"
	if rec.Tween then
		rec.Tween:Cancel()
	end
	rec.Model:Destroy()
end

local function createScooter(id: string, mutation: string?)
	local def = Config.getScooter(id)
	local mut = Config.getMutation(mutation)
	local model = ScooterBuilder.build(def, mut, def.Rarity)
	local rec = {
		Model = model,
		Root = model.PrimaryPart,
		Id = id,
		Mutation = mutation,
		Def = def,
		State = "None",
	}
	local attachment = Instance.new("Attachment")
	attachment.Name = "PromptAttachment"
	attachment.Position = Vector3.new(0, 2.5, 0)
	attachment.Parent = rec.Root
	rec.PromptAttachment = attachment
	model:SetAttribute("ScooterId", id)
	model:SetAttribute("Mutation", mutation)
	model:SetAttribute("OwnerUserId", 0)
	return rec
end

local steal, sell -- weiter unten definiert

local function park(rec, plot, padIndex: number)
	local pad = plot.Pads[padIndex]
	rec.State = "Parked"
	rec.Plot = plot
	rec.PadIndex = padIndex
	pad.Scooter = rec
	pad.Reserved = nil
	rec.Root.Anchored = true
	rec.Model:PivotTo(pad.CFrame)
	rec.Model:SetAttribute("State", "Parked")

	local owner = plot.Owner
	local ownerId = if owner then owner.UserId else 0
	rec.Model:SetAttribute("OwnerUserId", ownerId)
	local income = Config.income(rec.Id, rec.Mutation, if owner then rebirths[owner] or 0 else 0)
	ScooterBuilder.setInfo(rec.Model, Format.money(income) .. "/s")

	clearPrompts(rec)
	local stealPrompt = makePrompt("StealPrompt", "Klaue!", rec.Def.Name, 1.2)
	stealPrompt:SetAttribute("Kind", "Steal")
	stealPrompt:SetAttribute("OwnerUserId", ownerId)
	CollectionService:AddTag(stealPrompt, "OwnerPrompt")
	stealPrompt.Triggered:Connect(function(player)
		steal(player, rec)
	end)
	stealPrompt.Parent = rec.PromptAttachment

	local sellPrompt = makePrompt("SellPrompt", "Verchaufe " .. Format.money(Config.sellPrice(rec.Id, rec.Mutation)), rec.Def.Name, 1)
	sellPrompt:SetAttribute("Kind", "Sell")
	sellPrompt:SetAttribute("OwnerUserId", ownerId)
	CollectionService:AddTag(sellPrompt, "OwnerPrompt")
	sellPrompt.Triggered:Connect(function(player)
		sell(player, rec)
	end)
	sellPrompt.Parent = rec.PromptAttachment
end

-- Fährt den Scooter Punkt für Punkt ab und ruft danach onDone auf.
local function driveAlong(rec, points, onDone)
	local index = 0
	local function step()
		if rec.State ~= "Moving" then
			return
		end
		index += 1
		local target = points[index]
		if not target then
			onDone()
			return
		end
		local from = rec.Root.Position
		local flat = Vector3.new(target.X, from.Y, target.Z)
		local facing = rec.Root.CFrame
		if (flat - from).Magnitude > 0.05 then
			facing = CFrame.lookAt(from, flat)
		end
		rec.Root.CFrame = facing
		local goal = CFrame.lookAt(target, target + facing.LookVector)
		local duration = math.max((target - from).Magnitude / Config.DRIVE_SPEED, 0.05)
		local tween = TweenService:Create(rec.Root, TweenInfo.new(duration, Enum.EasingStyle.Linear), { CFrame = goal })
		rec.Tween = tween
		tween.Completed:Connect(function(state)
			if state == Enum.PlaybackState.Completed then
				step()
			end
		end)
		tween:Play()
	end
	step()
end

-- Strasse ----------------------------------------------------------------
local function streetCFrame(rec): CFrame
	local pos = Vector3.new(rec.X, map.StreetY, rec.Lane.Z)
	return CFrame.lookAt(pos, pos + Vector3.new(rec.Lane.Dir, 0, 0))
end

local function buy(player: Player, rec)
	if rec.State ~= "Street" then
		return
	end
	local plot = playerPlot[player]
	if not plot then
		notify(player, "Du hesch kei Garage.", "bad")
		return
	end
	local price = Config.price(rec.Id, rec.Mutation)
	if (money[player] or 0) < price then
		notify(player, "Nöd gnueg Gäld! " .. rec.Def.Name .. " choschtet " .. Format.money(price) .. ".", "bad")
		return
	end
	local padIndex = freePad(plot)
	if not padIndex then
		notify(player, "Dini Garage isch voll! Verchauf zerscht en Scooter.", "bad")
		return
	end

	addMoney(player, -price)
	rec.State = "Moving"
	rec.Model:SetAttribute("State", "Moving")
	rec.Model:SetAttribute("OwnerUserId", player.UserId)
	rec.Plot = plot
	rec.PadIndex = padIndex
	plot.Pads[padIndex].Scooter = rec
	clearPrompts(rec)
	ScooterBuilder.setInfo(rec.Model, "→ " .. player.DisplayName)
	notify(player, "Kauft: " .. rec.Def.Name .. "! Er fahrt i dini Garage.", "good")

	local padPos = plot.Pads[padIndex].CFrame.Position
	local points = {
		Vector3.new(plot.EntranceOutside.X, map.StreetY, rec.Lane.Z),
		plot.EntranceOutside,
		plot.EntranceInside,
		padPos,
	}
	driveAlong(rec, points, function()
		park(rec, plot, padIndex)
	end)
end

local function spawnStreetScooter(startX: number?)
	local luck = if isRush() then Config.RUSH_LUCK else 1
	local id = Config.pickScooter(rand, luck)
	local mutation = Config.pickMutation(rand, luck)
	local rec = createScooter(id, mutation)
	local lane = map.Lanes[rng:NextInteger(1, #map.Lanes)]
	rec.Lane = lane
	rec.X = startX or (-lane.Dir * map.StreetHalfLength)
	rec.State = "Street"
	rec.Model:SetAttribute("State", "Street")
	rec.Model:PivotTo(streetCFrame(rec))

	local price = Config.price(id, mutation)
	ScooterBuilder.setInfo(rec.Model, Format.money(price))
	local prompt = makePrompt("BuyPrompt", "Kaufe " .. Format.money(price), rec.Def.Name, 0)
	prompt.Triggered:Connect(function(player)
		buy(player, rec)
	end)
	prompt.Parent = rec.PromptAttachment

	rec.Model.Parent = map.ScooterFolder
	table.insert(streetScooters, rec)

	if rec.Def.Rarity >= 6 or mutation == "regeboge" then
		local label = Config.Rarities[rec.Def.Rarity].Name
		local mut = Config.getMutation(mutation)
		if mut then
			label = mut.Name .. " " .. label
		end
		notifyAll("🚨 " .. label .. "e Scooter uf de Strass: " .. rec.Def.Name .. "!", "event")
	end
end

local function updateStreet(dt: number)
	for i = #streetScooters, 1, -1 do
		local rec = streetScooters[i]
		if rec.State ~= "Street" then
			table.remove(streetScooters, i)
		else
			rec.X += rec.Lane.Dir * Config.STREET_SPEED * dt
			if math.abs(rec.X) > map.StreetHalfLength + 1 then
				destroyRec(rec)
				table.remove(streetScooters, i)
			else
				rec.Root.CFrame = streetCFrame(rec)
			end
		end
	end
end

-- Klauen -------------------------------------------------------------------
local function stopCarry(player: Player)
	local info = carrying[player]
	if not info then
		return nil
	end
	carrying[player] = nil
	if info.Weld then
		info.Weld:Destroy()
	end
	local humanoid = info.Humanoid
	if humanoid and humanoid.Parent then
		humanoid.WalkSpeed = Config.WALK_SPEED
		humanoid.HipHeight = info.OldHipHeight
	end
	info.Rec.Root.Anchored = true
	player:SetAttribute("Carrying", nil)
	player:SetAttribute("Battery", nil)
	local myPlot = playerPlot[player]
	if myPlot then
		local pad = myPlot.Pads[info.PadIndex]
		if pad.Reserved == info.Rec then
			pad.Reserved = nil
		end
	end
	return info
end

-- Scooter zurück zum Besitzer (oder weg, wenn der Besitzer weg ist).
local function returnHome(rec)
	local plot = rec.Plot
	if plot and plot.Owner and plot.Pads[rec.PadIndex].Scooter == rec then
		park(rec, plot, rec.PadIndex)
	else
		destroyRec(rec)
	end
end

local function dropCarry(player: Player, message: string?)
	local info = stopCarry(player)
	if not info then
		return
	end
	returnHome(info.Rec)
	if message then
		notify(player, message, "bad")
	end
end

local function deliverCarry(player: Player)
	local info = carrying[player]
	local myPlot = playerPlot[player]
	if not info or not myPlot then
		return
	end
	local padIndex = info.PadIndex
	stopCarry(player)
	local rec = info.Rec
	local origin = rec.Plot
	local victim = origin and origin.Owner
	if origin and origin.Pads[rec.PadIndex].Scooter == rec then
		origin.Pads[rec.PadIndex].Scooter = nil
	end
	park(rec, myPlot, padIndex)
	notify(player, "Klaut! " .. rec.Def.Name .. " ghört jetzt dir! 😎", "good")
	if victim and victim ~= player then
		notify(victim, player.DisplayName .. " het din " .. rec.Def.Name .. " gklaut! 😡", "bad")
	end
end

function steal(player: Player, rec)
	if rec.State ~= "Parked" then
		return
	end
	local plot = rec.Plot
	if not plot or plot.Owner == nil or plot.Owner == player then
		return
	end
	if carrying[player] then
		notify(player, "Du fahrsch scho en Scooter!", "bad")
		return
	end
	if isLocked(plot) then
		notify(player, "Die Garage isch abgschlosse! 🔒", "bad")
		return
	end
	local myPlot = playerPlot[player]
	if not myPlot then
		return
	end
	local padIndex = freePad(myPlot)
	if not padIndex then
		notify(player, "Dini Garage isch voll! Verchauf zerscht en Scooter.", "bad")
		return
	end
	local _, hrp, humanoid = getCharacterParts(player)
	if not hrp or (hrp.Position - rec.Root.Position).Magnitude > 16 then
		return
	end

	myPlot.Pads[padIndex].Reserved = rec
	clearPrompts(rec)
	rec.State = "Carried"
	rec.Model:SetAttribute("State", "Carried")

	-- Den Scooter unter die Füsse schweissen und den Spieler etwas anheben.
	local oldHipHeight = humanoid.HipHeight
	local below = 3
	if humanoid.RigType == Enum.HumanoidRigType.R15 then
		humanoid.HipHeight = oldHipHeight + Config.DECK_HEIGHT
		below = humanoid.HipHeight + hrp.Size.Y / 2
	end
	rec.Root.Anchored = false
	rec.Model:PivotTo(hrp.CFrame * CFrame.new(0, -below, 0))
	local weld = Instance.new("WeldConstraint")
	weld.Part0 = hrp
	weld.Part1 = rec.Root
	weld.Parent = rec.Root
	humanoid.WalkSpeed = Config.RIDE_SPEED

	carrying[player] = {
		Rec = rec,
		Battery = 1,
		Duration = Config.batterySeconds(rec.Def.Rarity),
		Weld = weld,
		Humanoid = humanoid,
		OldHipHeight = oldHipHeight,
		PadIndex = padIndex,
	}
	player:SetAttribute("Carrying", rec.Def.Name)
	player:SetAttribute("Battery", 1)

	notify(player, "Fahr schnell i dini Garage, bevor de Akku leer isch! 🔋", "info")
	notify(plot.Owner, "🚨 " .. player.DisplayName .. " klaut din " .. rec.Def.Name .. "! Schubs en abe!", "bad")
end

function sell(player: Player, rec)
	if rec.State ~= "Parked" or not rec.Plot or rec.Plot.Owner ~= player then
		return
	end
	local value = Config.sellPrice(rec.Id, rec.Mutation)
	rec.Plot.Pads[rec.PadIndex].Scooter = nil
	destroyRec(rec)
	addMoney(player, value)
	notify(player, rec.Def.Name .. " verchauft für " .. Format.money(value) .. ".", "good")
end

local lastBatteryUpdate = 0
local function updateCarrying(dt: number)
	local sendBattery = now() - lastBatteryUpdate > 0.1
	if sendBattery then
		lastBatteryUpdate = now()
	end
	for player, info in carrying do
		local character, hrp, humanoid = getCharacterParts(player)
		if not character or humanoid ~= info.Humanoid then
			dropCarry(player, "Du hesch de Scooter verlore!")
		else
			info.Battery -= dt / info.Duration
			local myPlot = playerPlot[player]
			if myPlot and MapBuilder.isInPlot(myPlot, hrp.Position) then
				deliverCarry(player)
			elseif info.Battery <= 0 then
				dropCarry(player, "🔋 Akku leer! De Scooter fahrt hei.")
			elseif sendBattery then
				player:SetAttribute("Battery", info.Battery)
			end
		end
	end
end

-- Schubser (Werkzeug) ------------------------------------------------------
local function onGlove(player: Player, tool: Tool)
	local t = now()
	if (lastGlove[player] or 0) + Config.GLOVE_COOLDOWN > t then
		return
	end
	lastGlove[player] = t
	local _, hrp = getCharacterParts(player)
	if not hrp then
		return
	end

	-- kleiner "Schlag": Griff kurz nach vorne
	tool.Grip = CFrame.new(0, 0, 1.2)
	task.delay(0.15, function()
		tool.Grip = CFrame.new()
	end)

	for _, other in Players:GetPlayers() do
		if other ~= player then
			local _, otherHrp = getCharacterParts(other)
			if otherHrp then
				local offset = otherHrp.Position - hrp.Position
				local flat = Vector3.new(offset.X, 0, offset.Z)
				local dist = offset.Magnitude
				if dist <= Config.GLOVE_RANGE and flat.Magnitude > 0.01 then
					local dir = flat.Unit
					if dir:Dot(hrp.CFrame.LookVector) > 0.2 or dist < 4 then
						KnockbackRemote:FireClient(other, dir * Config.GLOVE_PUSH + Vector3.new(0, Config.GLOVE_LIFT, 0))
						if carrying[other] then
							dropCarry(other, player.DisplayName .. " het di vom Scooter gschubst! 💥")
							notify(player, "Erwischt! De Scooter isch wieder dihei. 💪", "good")
						end
					end
				end
			end
		end
	end
end

local function giveGlove(player: Player)
	local backpack = player:FindFirstChildOfClass("Backpack") or player:WaitForChild("Backpack", 5)
	if not backpack or backpack:FindFirstChild("Schubser") then
		return
	end
	local tool = Instance.new("Tool")
	tool.Name = "Schubser"
	tool.ToolTip = "Schubs Diebe vom Scooter!"
	tool.CanBeDropped = false
	local handle = Instance.new("Part")
	handle.Name = "Handle"
	handle.Shape = Enum.PartType.Ball
	handle.Size = Vector3.new(1.5, 1.5, 1.5)
	handle.Color = Color3.fromRGB(220, 30, 30)
	handle.Material = Enum.Material.SmoothPlastic
	handle.CanCollide = false
	handle.Massless = true
	handle.Parent = tool
	tool.Activated:Connect(function()
		onGlove(player, tool)
	end)
	tool.Parent = backpack
end

-- Garagen ----------------------------------------------------------------
local function setSign(plot)
	local text = if plot.Owner then "🛴 " .. plot.Owner.DisplayName else "Frei"
	for _, label in plot.SignLabels do
		label.Text = text
	end
end

local function tryLock(plot)
	local t = now()
	if t < plot.LockReadyAt then
		return
	end
	plot.LockedUntil = t + Config.LOCK_DURATION
	plot.LockReadyAt = plot.LockedUntil + Config.LOCK_COOLDOWN
	if plot.Owner then
		plot.Owner:SetAttribute("LockedUntil", plot.LockedUntil)
		plot.Owner:SetAttribute("LockReadyAt", plot.LockReadyAt)
		notify(plot.Owner, "🔒 Garage abgschlosse für " .. Config.LOCK_DURATION .. " Sekunde!", "good")
	end
end

local function clearPlotScooters(plot)
	for _, pad in plot.Pads do
		local rec = pad.Scooter
		if rec then
			if rec.State == "Carried" then
				rec.Plot = nil -- der Dieb darf ihn trotzdem heimbringen
			else
				destroyRec(rec)
			end
		end
		pad.Scooter = nil
		pad.Stored = 0
		pad.CollectLabel.Text = ""
	end
end

local function assignPlot(player: Player)
	for _, plot in plots do
		if plot.Owner == nil then
			plot.Owner = player
			plot.LockedUntil = 0
			plot.LockReadyAt = 0
			plot.Gate:SetAttribute("OwnerUserId", player.UserId)
			playerPlot[player] = plot
			player:SetAttribute("PlotIndex", plot.Index)
			player:SetAttribute("LockedUntil", 0)
			player:SetAttribute("LockReadyAt", 0)
			setSign(plot)
			return plot
		end
	end
	return nil
end

for _, plot in plots do
	setSign(plot)
	plot.LockButton.Touched:Connect(function(hit)
		local player = Players:GetPlayerFromCharacter(hit.Parent)
		if player and player == plot.Owner then
			tryLock(plot)
		end
	end)
	for _, pad in plot.Pads do
		pad.Collect.Touched:Connect(function(hit)
			local player = Players:GetPlayerFromCharacter(hit.Parent)
			if not player or player ~= plot.Owner or pad.Stored < 1 then
				return
			end
			local t = now()
			if t - pad.LastCollect < 0.3 then
				return
			end
			pad.LastCollect = t
			local amount = math.floor(pad.Stored)
			pad.Stored -= amount
			addMoney(player, amount)
			pad.CollectLabel.Text = ""
			PopupRemote:FireClient(player, "+" .. Format.money(amount), pad.Collect.Position + Vector3.new(0, 3, 0))
		end)
	end
end

-- Spieler ------------------------------------------------------------------
local function saveData(player: Player)
	if not canSave[player] then
		return
	end
	local list = {}
	local plot = playerPlot[player]
	if plot then
		for _, pad in plot.Pads do
			local rec = pad.Scooter
			if rec and (rec.State == "Parked" or rec.State == "Moving") then
				table.insert(list, { Id = rec.Id, Mut = rec.Mutation })
			end
		end
	end
	PlayerData.save(player, {
		Money = math.floor(money[player] or 0),
		Rebirths = rebirths[player] or 0,
		Scooters = list,
	})
end

local function onCharacter(player: Player, character: Model)
	local humanoid = character:WaitForChild("Humanoid", 10)
	local hrp = character:WaitForChild("HumanoidRootPart", 10)
	if not humanoid or not hrp then
		return
	end
	humanoid.WalkSpeed = Config.WALK_SPEED
	local plot = playerPlot[player]
	if plot then
		task.wait()
		character:PivotTo(plot.SpawnCFrame)
	end
	giveGlove(player)
end

local function onPlayerAdded(player: Player)
	local stats = Instance.new("Folder")
	stats.Name = "leaderstats"
	local cash = Instance.new("NumberValue")
	cash.Name = "Gäld"
	cash.Parent = stats
	local rb = Instance.new("IntValue")
	rb.Name = "Rebirths"
	rb.Parent = stats
	stats.Parent = player

	local data, ok = PlayerData.load(player)
	if not player.Parent then
		return -- schon wieder weg
	end
	canSave[player] = ok
	setRebirths(player, data.Rebirths)
	setMoney(player, data.Money)

	local plot = assignPlot(player)
	if plot then
		for i, saved in data.Scooters do
			if i > #plot.Pads then
				break
			end
			local rec = createScooter(saved.Id, saved.Mut)
			rec.Model.Parent = map.ScooterFolder
			park(rec, plot, i)
		end
	else
		notify(player, "Alli Garage sind bsetzt. Du chasch trotzdem umeluege!", "bad")
	end

	player.CharacterAdded:Connect(function(character)
		onCharacter(player, character)
	end)
	if player.Character then
		task.spawn(onCharacter, player, player.Character)
	end
	notify(player, "Willkomme bi Scooter-Klau! 🛴", "event")
end

local function onPlayerRemoving(player: Player)
	if carrying[player] then
		dropCarry(player)
	end
	saveData(player)
	local plot = playerPlot[player]
	if plot then
		clearPlotScooters(plot)
		plot.Owner = nil
		plot.LockedUntil = 0
		plot.LockReadyAt = 0
		plot.Gate:SetAttribute("OwnerUserId", 0)
		setSign(plot)
	end
	playerPlot[player] = nil
	money[player] = nil
	rebirths[player] = nil
	canSave[player] = nil
	lastGlove[player] = nil
end

Players.PlayerAdded:Connect(onPlayerAdded)
Players.PlayerRemoving:Connect(onPlayerRemoving)
for _, player in Players:GetPlayers() do
	task.spawn(onPlayerAdded, player)
end

game:BindToClose(function()
	for _, player in Players:GetPlayers() do
		saveData(player)
	end
end)

RebirthRemote.OnServerEvent:Connect(function(player)
	local count = rebirths[player] or 0
	local cost = Config.rebirthCost(count)
	if (money[player] or 0) < cost then
		notify(player, "Für Rebirth bruchsch " .. Format.money(cost) .. ".", "bad")
		return
	end
	if carrying[player] then
		dropCarry(player)
	end
	local plot = playerPlot[player]
	if plot then
		clearPlotScooters(plot)
	end
	setRebirths(player, count + 1)
	setMoney(player, Config.START_MONEY)
	notify(
		player,
		"♻️ Rebirth! Dis Iikomme isch jetzt x" .. Config.rebirthMult(count + 1) .. ".",
		"event"
	)
end)

-- Schleifen ---------------------------------------------------------------
RunService.Heartbeat:Connect(function(dt)
	updateStreet(dt)
	updateCarrying(dt)
end)

-- Geld verdienen (jede Sekunde)
task.spawn(function()
	while true do
		task.wait(1)
		for _, plot in plots do
			local owner = plot.Owner
			if owner then
				local total = 0
				for _, pad in plot.Pads do
					local rec = pad.Scooter
					if rec and rec.State == "Parked" then
						local income = Config.income(rec.Id, rec.Mutation, rebirths[owner] or 0)
						pad.Stored += income
						total += income
					end
					pad.CollectLabel.Text = if pad.Stored >= 1 then Format.money(pad.Stored) else ""
				end
				owner:SetAttribute("Income", total)
				owner:SetAttribute("ScooterCount", countScooters(plot))
			end
		end
	end
end)

-- Schloss, Tor und Rauswerfen (5x pro Sekunde)
task.spawn(function()
	while true do
		task.wait(0.2)
		local t = now()
		for _, plot in plots do
			local locked = isLocked(plot)
			if plot.Gate:GetAttribute("Locked") ~= locked then
				plot.Gate:SetAttribute("Locked", locked)
				plot.Gate.Transparency = if locked then 0.45 else 1
			end
			if not plot.Owner then
				plot.LockLabel.Text = ""
				plot.LockButton.Color = Color3.fromRGB(120, 120, 120)
			elseif locked then
				plot.LockLabel.Text = "🔒 Gschlosse " .. Format.time(plot.LockedUntil - t)
				plot.LockButton.Color = Color3.fromRGB(255, 70, 70)
			elseif t < plot.LockReadyAt then
				plot.LockLabel.Text = "⏳ Schloss lädt " .. Format.time(plot.LockReadyAt - t)
				plot.LockButton.Color = Color3.fromRGB(255, 170, 40)
			else
				plot.LockLabel.Text = "🔒 Druf stah = abschliesse"
				plot.LockButton.Color = Color3.fromRGB(60, 220, 90)
			end

			-- Fremde, die in einer abgeschlossenen Garage stehen, fliegen raus.
			if locked then
				for _, player in Players:GetPlayers() do
					if player ~= plot.Owner then
						local character, hrp = getCharacterParts(player)
						if character and MapBuilder.isInPlot(plot, hrp.Position) then
							character:PivotTo(plot.EjectCFrame)
						end
					end
				end
			end
		end
	end
end)

-- Stosszeit: mehr und seltenere Scooter
task.spawn(function()
	while true do
		task.wait(Config.RUSH_EVERY)
		ReplicatedStorage:SetAttribute("RushUntil", now() + Config.RUSH_DURATION)
		MapBuilder.setRush(map, true)
		notifyAll("🚦 STOSSZYT! Meh und seltneri Scooter für " .. Config.RUSH_DURATION .. " Sekunde!", "event")
		task.wait(Config.RUSH_DURATION)
		MapBuilder.setRush(map, false)
	end
end)

-- Neue Scooter auf die Strasse
for _ = 1, 14 do
	spawnStreetScooter(rng:NextNumber(-map.StreetHalfLength, map.StreetHalfLength))
end
task.spawn(function()
	while true do
		task.wait(if isRush() then Config.SPAWN_INTERVAL * Config.RUSH_SPAWN_FACTOR else Config.SPAWN_INTERVAL)
		spawnStreetScooter()
	end
end)

-- Automatisch speichern
task.spawn(function()
	while true do
		task.wait(60)
		for _, player in Players:GetPlayers() do
			saveData(player)
		end
	end
end)
