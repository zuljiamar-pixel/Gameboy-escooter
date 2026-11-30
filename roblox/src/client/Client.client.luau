-- Scooter-Klau: alles, was jeder Spieler bei sich sieht (Anzeige, Meldungen,
-- Akku-Balken, Hilfe) und ein paar Dinge, die nur lokal passieren.

local CollectionService = game:GetService("CollectionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("Config"))
local Format = require(Shared:WaitForChild("Format"))
local Remotes = ReplicatedStorage:WaitForChild("Remotes")

local function now(): number
	return workspace:GetServerTimeNow()
end

-- Prompts: "Klaue" nur bei fremden, "Verchaufe" nur bei eigenen Scootern -----
local function setupOwnerPrompt(prompt)
	if not prompt:IsA("ProximityPrompt") then
		return
	end
	local mine = prompt:GetAttribute("OwnerUserId") == player.UserId
	local isSell = prompt:GetAttribute("Kind") == "Sell"
	prompt.Enabled = isSell == mine
end
CollectionService:GetInstanceAddedSignal("OwnerPrompt"):Connect(setupOwnerPrompt)
for _, prompt in CollectionService:GetTagged("OwnerPrompt") do
	setupOwnerPrompt(prompt)
end

-- Lasertor: fest für alle ausser den Besitzer -------------------------------
local function setupGate(gate)
	local function update()
		local locked = gate:GetAttribute("Locked") == true
		local mine = gate:GetAttribute("OwnerUserId") == player.UserId
		gate.CanCollide = locked and not mine
	end
	gate:GetAttributeChangedSignal("Locked"):Connect(update)
	gate:GetAttributeChangedSignal("OwnerUserId"):Connect(update)
	update()
end
CollectionService:GetInstanceAddedSignal("PlotGate"):Connect(setupGate)
for _, gate in CollectionService:GetTagged("PlotGate") do
	setupGate(gate)
end

-- Regenbogen-Teile ---------------------------------------------------------
RunService.RenderStepped:Connect(function()
	local color = Color3.fromHSV((os.clock() * 0.25) % 1, 0.8, 1)
	for _, item in CollectionService:GetTagged("Rainbow") do
		if item:IsA("BasePart") then
			item.Color = color
		elseif item:IsA("TextLabel") then
			item.TextColor3 = color
		end
	end
end)

-- Geschubst werden ---------------------------------------------------------
Remotes:WaitForChild("Knockback").OnClientEvent:Connect(function(velocity: Vector3)
	local character = player.Character
	local hrp = character and character:FindFirstChild("HumanoidRootPart")
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if not hrp or not humanoid then
		return
	end
	humanoid.PlatformStand = true
	hrp.AssemblyLinearVelocity = velocity
	hrp.AssemblyAngularVelocity = Vector3.new(math.random(-8, 8), 0, math.random(-8, 8))
	task.delay(0.9, function()
		if humanoid.Parent then
			humanoid.PlatformStand = false
			humanoid:ChangeState(Enum.HumanoidStateType.GettingUp)
		end
	end)
end)

-- Oberfläche ---------------------------------------------------------------
local FONT = Enum.Font.FredokaOne
local DARK = Color3.fromRGB(25, 25, 35)

local function make(className: string, props, children)
	local inst = Instance.new(className)
	local parent = props.Parent
	for key, value in props do
		if key ~= "Parent" then
			inst[key] = value
		end
	end
	for _, child in children or {} do
		child.Parent = inst
	end
	inst.Parent = parent
	return inst
end

local function corner(radius)
	return make("UICorner", { CornerRadius = UDim.new(0, radius or 12) })
end

local function stroke(color, thickness)
	return make("UIStroke", { Color = color or Color3.new(0, 0, 0), Thickness = thickness or 2 })
end

local function label(props, children)
	props.BackgroundTransparency = props.BackgroundTransparency or 1
	props.Font = props.Font or FONT
	props.TextScaled = true
	props.TextColor3 = props.TextColor3 or Color3.new(1, 1, 1)
	return make("TextLabel", props, children)
end

local gui = make("ScreenGui", {
	Name = "ScooterKlauUI",
	ResetOnSpawn = false,
	ZIndexBehavior = Enum.ZIndexBehavior.Sibling,
	Parent = player:WaitForChild("PlayerGui"),
})

-- Geld oben in der Mitte
local moneyFrame = make("Frame", {
	AnchorPoint = Vector2.new(0.5, 0),
	Position = UDim2.new(0.5, 0, 0, 6),
	Size = UDim2.fromOffset(230, 54),
	BackgroundColor3 = DARK,
	BackgroundTransparency = 0.15,
	Parent = gui,
}, { corner(14), stroke(Color3.fromRGB(255, 215, 60), 2) })
local moneyLabel = label({
	Position = UDim2.new(0, 10, 0, 4),
	Size = UDim2.new(1, -20, 0.6, -4),
	TextColor3 = Color3.fromRGB(255, 225, 90),
	Text = "Fr. 0",
	Parent = moneyFrame,
})
local incomeLabel = label({
	Position = UDim2.new(0, 10, 0.6, 0),
	Size = UDim2.new(1, -20, 0.4, -6),
	TextColor3 = Color3.fromRGB(140, 255, 140),
	Text = "+ Fr. 0/s",
	Parent = moneyFrame,
})

-- Stosszeit-Banner
local rushLabel = label({
	AnchorPoint = Vector2.new(0.5, 0),
	Position = UDim2.new(0.5, 0, 0, 66),
	Size = UDim2.fromOffset(280, 30),
	BackgroundTransparency = 0.1,
	BackgroundColor3 = Color3.fromRGB(200, 30, 30),
	Visible = false,
	Parent = gui,
})
corner(10).Parent = rushLabel

-- Knöpfe oben links (unten links ist auf dem Handy der Joystick)
local buttonColumn = make("Frame", {
	Position = UDim2.new(0, 12, 0, 12),
	Size = UDim2.fromOffset(170, 140),
	BackgroundTransparency = 1,
	Parent = gui,
}, {
	make("UIListLayout", { Padding = UDim.new(0, 8), SortOrder = Enum.SortOrder.LayoutOrder }),
})

local rebirthButton = make("TextButton", {
	LayoutOrder = 1,
	Size = UDim2.fromOffset(170, 54),
	BackgroundColor3 = Color3.fromRGB(150, 60, 220),
	Font = FONT,
	TextScaled = true,
	TextColor3 = Color3.new(1, 1, 1),
	Text = "♻️ Rebirth",
	AutoButtonColor = true,
	Parent = buttonColumn,
}, { corner(12), stroke(Color3.new(0, 0, 0), 2), make("UIPadding", {
	PaddingLeft = UDim.new(0, 8),
	PaddingRight = UDim.new(0, 8),
	PaddingTop = UDim.new(0, 4),
	PaddingBottom = UDim.new(0, 4),
}) })

local helpButton = make("TextButton", {
	LayoutOrder = 2,
	Size = UDim2.fromOffset(170, 36),
	BackgroundColor3 = Color3.fromRGB(50, 120, 220),
	Font = FONT,
	TextScaled = true,
	TextColor3 = Color3.new(1, 1, 1),
	Text = "❓ Wie gaht das?",
	Parent = buttonColumn,
}, { corner(12), stroke(Color3.new(0, 0, 0), 2) })

-- Garagen-Status unter den Knöpfen links (oben in der Mitte bleibt frei)
local lockLabel = label({
	LayoutOrder = 3,
	Size = UDim2.fromOffset(170, 30),
	BackgroundTransparency = 0.2,
	BackgroundColor3 = DARK,
	Text = "",
	Parent = buttonColumn,
}, { make("UIPadding", { PaddingLeft = UDim.new(0, 6), PaddingRight = UDim.new(0, 6) }) })
corner(10).Parent = lockLabel

-- Akku-Balken (nur beim Klauen)
local batteryFrame = make("Frame", {
	AnchorPoint = Vector2.new(0.5, 1),
	Position = UDim2.new(0.5, 0, 1, -100),
	Size = UDim2.fromOffset(360, 56),
	BackgroundColor3 = DARK,
	BackgroundTransparency = 0.1,
	Visible = false,
	Parent = gui,
}, { corner(12), stroke(Color3.new(1, 1, 1), 2) })
local batteryBar = make("Frame", {
	Position = UDim2.fromOffset(6, 30),
	Size = UDim2.new(1, -12, 0, 20),
	BackgroundColor3 = Color3.fromRGB(60, 60, 70),
	Parent = batteryFrame,
}, { corner(8) })
local batteryFill = make("Frame", {
	Size = UDim2.fromScale(1, 1),
	BackgroundColor3 = Color3.fromRGB(80, 230, 90),
	Parent = batteryBar,
}, { corner(8) })
local batteryText = label({
	Position = UDim2.fromOffset(6, 2),
	Size = UDim2.new(1, -12, 0, 26),
	Text = "",
	Parent = batteryFrame,
})

-- Meldungen rechts (auf kleinen Bildschirmen nur 2, damit sie nicht über
-- dem Springen-Knopf liegen)
local toastList = make("Frame", {
	AnchorPoint = Vector2.new(1, 0),
	Position = UDim2.new(1, -12, 0, 118),
	Size = UDim2.new(0, 250, 0.7, 0),
	BackgroundTransparency = 1,
	Parent = gui,
}, {
	make("UIListLayout", {
		Padding = UDim.new(0, 4),
		SortOrder = Enum.SortOrder.LayoutOrder,
		HorizontalAlignment = Enum.HorizontalAlignment.Right,
	}),
})

local TOAST_COLORS = {
	info = Color3.fromRGB(40, 90, 170),
	good = Color3.fromRGB(30, 150, 70),
	bad = Color3.fromRGB(190, 40, 40),
	event = Color3.fromRGB(200, 120, 0),
}

local toastCounter = 0
local function toast(text: string, kind: string?)
	toastCounter += 1
	local frame = make("Frame", {
		LayoutOrder = toastCounter,
		Size = UDim2.fromOffset(250, 38),
		BackgroundColor3 = TOAST_COLORS[kind or "info"] or TOAST_COLORS.info,
		BackgroundTransparency = 0.05,
		Parent = toastList,
	}, { corner(10), stroke(Color3.new(0, 0, 0), 1.5) })
	local textLabel = label({
		Position = UDim2.fromOffset(10, 4),
		Size = UDim2.new(1, -20, 1, -8),
		Text = text,
		TextWrapped = true,
		Parent = frame,
	})
	-- höchstens 4 Meldungen gleichzeitig, auf kleinen Bildschirmen 2
	local camera = workspace.CurrentCamera
	local maxToasts = if camera and camera.ViewportSize.Y < 500 then 2 else 4
	local frames = {}
	for _, child in toastList:GetChildren() do
		if child:IsA("Frame") then
			table.insert(frames, child)
		end
	end
	table.sort(frames, function(a, b)
		return a.LayoutOrder < b.LayoutOrder
	end)
	for i = 1, #frames - maxToasts do
		frames[i]:Destroy()
	end
	task.delay(4.5, function()
		if frame.Parent then
			local info = TweenInfo.new(0.4)
			TweenService:Create(frame, info, { BackgroundTransparency = 1 }):Play()
			TweenService:Create(textLabel, info, { TextTransparency = 1 }):Play()
			task.wait(0.45)
			frame:Destroy()
		end
	end)
end
Remotes:WaitForChild("Notify").OnClientEvent:Connect(toast)

-- "+Fr. 123" schwebt beim Einsammeln nach oben
Remotes:WaitForChild("Popup").OnClientEvent:Connect(function(text: string, position: Vector3)
	local anchor = make("Part", {
		Anchored = true,
		CanCollide = false,
		CanQuery = false,
		CanTouch = false,
		Transparency = 1,
		Size = Vector3.new(0.2, 0.2, 0.2),
		Position = position,
		Parent = workspace,
	})
	local billboard = make("BillboardGui", {
		Size = UDim2.fromOffset(150, 36),
		AlwaysOnTop = true,
		Adornee = anchor,
		Parent = anchor,
	})
	local popup = label({
		Size = UDim2.fromScale(1, 1),
		Text = text,
		TextColor3 = Color3.fromRGB(255, 230, 80),
		TextStrokeTransparency = 0,
		Parent = billboard,
	})
	local info = TweenInfo.new(1, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)
	TweenService:Create(billboard, info, { StudsOffset = Vector3.new(0, 4, 0) }):Play()
	TweenService:Create(popup, info, { TextTransparency = 1, TextStrokeTransparency = 1 }):Play()
	task.delay(1.05, function()
		anchor:Destroy()
	end)
end)

-- Hilfe-Fenster ------------------------------------------------------------
local helpFrame = make("Frame", {
	AnchorPoint = Vector2.new(0.5, 0.5),
	Position = UDim2.fromScale(0.5, 0.5),
	Size = UDim2.fromScale(0.92, 0.85),
	BackgroundColor3 = DARK,
	BackgroundTransparency = 0.05,
	Parent = gui,
}, {
	corner(16),
	stroke(Color3.fromRGB(255, 215, 60), 3),
	make("UISizeConstraint", { MaxSize = Vector2.new(460, 380) }),
})
label({
	Position = UDim2.fromOffset(16, 10),
	Size = UDim2.new(1, -32, 0, 48),
	TextColor3 = Color3.fromRGB(255, 225, 90),
	Text = "🛴 SCOOTER-KLAU",
	Parent = helpFrame,
})
label({
	Position = UDim2.fromOffset(20, 66),
	Size = UDim2.new(1, -40, 1, -140),
	Font = Enum.Font.GothamMedium,
	TextXAlignment = Enum.TextXAlignment.Left,
	TextYAlignment = Enum.TextYAlignment.Top,
	TextWrapped = true,
	Text = table.concat({
		"🛒  Kauf Scooter uf de Strass (E drücke).",
		"🏠  Sie fahred selber i dini Garage und verdiened Gäld.",
		"💰  Lauf über di gälb Kasse, zum s'Gäld iizsammle.",
		"😈  Klau Scooter vo de andere: du fahrsch druf hei, bevor de Akku leer isch!",
		"🥊  Mit em Schubser schubsisch Diebe vom Scooter.",
		"🔒  Stand uf de grüen Chnopf, zum dini Garage abzschliesse.",
		"🚦  Bi de Stosszyt chömed meh und seltneri Scooter.",
	}, "\n"),
	Parent = helpFrame,
})
local closeHelp = make("TextButton", {
	AnchorPoint = Vector2.new(0.5, 1),
	Position = UDim2.new(0.5, 0, 1, -16),
	Size = UDim2.fromOffset(200, 50),
	BackgroundColor3 = Color3.fromRGB(40, 170, 80),
	Font = FONT,
	TextScaled = true,
	TextColor3 = Color3.new(1, 1, 1),
	Text = "Los gahts! 🛴",
	Parent = helpFrame,
}, { corner(12), stroke(Color3.new(0, 0, 0), 2) })

closeHelp.Activated:Connect(function()
	helpFrame.Visible = false
end)
helpButton.Activated:Connect(function()
	helpFrame.Visible = not helpFrame.Visible
end)

-- Rebirth mit Nachfrage ------------------------------------------------------
local rebirthConfirmUntil = 0
rebirthButton.Activated:Connect(function()
	local cost = player:GetAttribute("RebirthCost") or Config.rebirthCost(0)
	if (player:GetAttribute("Money") or 0) < cost then
		toast("Für Rebirth bruchsch " .. Format.money(cost) .. ".", "bad")
		return
	end
	if os.clock() < rebirthConfirmUntil then
		rebirthConfirmUntil = 0
		Remotes.Rebirth:FireServer()
	else
		rebirthConfirmUntil = os.clock() + 3
	end
end)

-- Anzeige aktualisieren ---------------------------------------------------
local function lerpColor(a: Color3, b: Color3, t: number)
	return a:Lerp(b, math.clamp(t, 0, 1))
end

RunService.Heartbeat:Connect(function()
	local t = now()
	moneyLabel.Text = Format.money(player:GetAttribute("Money") or 0)
	incomeLabel.Text = "+ " .. Format.money(player:GetAttribute("Income") or 0) .. "/s  ·  🛴 "
		.. (player:GetAttribute("ScooterCount") or 0) .. "/" .. Config.PADS_PER_PLOT

	-- Rebirth
	local rebirths = player:GetAttribute("Rebirths") or 0
	local cost = player:GetAttribute("RebirthCost") or Config.rebirthCost(rebirths)
	if os.clock() < rebirthConfirmUntil then
		rebirthButton.Text = "Sicher? Alles isch weg!\nNomol drücke"
		rebirthButton.BackgroundColor3 = Color3.fromRGB(220, 50, 50)
	else
		rebirthButton.Text = "♻️ Rebirth " .. Format.money(cost) .. "\nIikomme x" .. Config.rebirthMult(rebirths + 1)
		local affordable = (player:GetAttribute("Money") or 0) >= cost
		rebirthButton.BackgroundColor3 = if affordable then Color3.fromRGB(150, 60, 220) else Color3.fromRGB(90, 80, 100)
	end

	-- Garage
	local lockedUntil = player:GetAttribute("LockedUntil") or 0
	local readyAt = player:GetAttribute("LockReadyAt") or 0
	if player:GetAttribute("PlotIndex") == nil then
		lockLabel.Text = "Kei Garage"
	elseif t < lockedUntil then
		lockLabel.Text = "🔒 Gschlosse " .. Format.time(lockedUntil - t)
		lockLabel.TextColor3 = Color3.fromRGB(255, 120, 120)
	elseif t < readyAt then
		lockLabel.Text = "🔓 Schloss lädt " .. Format.time(readyAt - t)
		lockLabel.TextColor3 = Color3.fromRGB(255, 200, 100)
	else
		lockLabel.Text = "🔓 Schloss bereit"
		lockLabel.TextColor3 = Color3.fromRGB(140, 255, 140)
	end

	-- Stosszeit
	local rushUntil = ReplicatedStorage:GetAttribute("RushUntil") or 0
	if t < rushUntil then
		rushLabel.Visible = true
		rushLabel.Text = "🚦 STOSSZYT! " .. Format.time(rushUntil - t)
	else
		rushLabel.Visible = false
	end

	-- Akku
	local carryingName = player:GetAttribute("Carrying")
	if carryingName then
		local battery = player:GetAttribute("Battery") or 0
		batteryFrame.Visible = true
		batteryFill.Size = UDim2.fromScale(math.clamp(battery, 0, 1), 1)
		batteryFill.BackgroundColor3 =
			lerpColor(Color3.fromRGB(230, 50, 40), Color3.fromRGB(80, 230, 90), battery * 1.6)
		batteryText.Text = "🛴 " .. carryingName .. " · fahr hei i dini Garage!"
	else
		batteryFrame.Visible = false
	end
end)

-- Hilfe nach 25 Sekunden von selbst schliessen
task.delay(25, function()
	helpFrame.Visible = false
end)
