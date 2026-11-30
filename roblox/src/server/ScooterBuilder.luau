-- Baut ein Scooter-Modell aus einfachen Teilen (keine Meshes nötig).
-- Der Scooter schaut nach -Z (vorne). "Root" ist ein unsichtbares Teil genau
-- auf Bodenhöhe; alle anderen Teile sind daran festgeschweisst. Wer den Root
-- bewegt, bewegt den ganzen Scooter.

local CollectionService = game:GetService("CollectionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))

local ScooterBuilder = {}

local function rgb(t)
	return Color3.fromRGB(t[1], t[2], t[3])
end

local function addLabel(parent, name, order, color, font)
	local label = Instance.new("TextLabel")
	label.Name = name
	label.BackgroundTransparency = 1
	label.Size = UDim2.new(1, 0, 1 / 3, 0)
	label.Position = UDim2.new(0, 0, (order - 1) / 3, 0)
	label.Font = font or Enum.Font.FredokaOne
	label.TextScaled = true
	label.TextColor3 = color
	label.TextStrokeTransparency = 0.2
	label.Text = ""
	label.Parent = parent
	return label
end

function ScooterBuilder.build(def, mut, rarity)
	local model = Instance.new("Model")
	model.Name = def.Name

	local root = Instance.new("Part")
	root.Name = "Root"
	root.Size = Vector3.new(1, 0.2, 1)
	root.Transparency = 1
	root.Anchored = true
	root.CanCollide = false
	root.CanTouch = false
	root.CanQuery = false
	root.Massless = true
	root.CFrame = CFrame.new()
	root.Parent = model
	model.PrimaryPart = root

	local body = rgb(def.Body)
	local accent = rgb(def.Accent)
	local dark = Color3.fromRGB(35, 35, 40)
	local rubber = Color3.fromRGB(20, 20, 20)
	local wheelRadius = if def.BigWheels then 0.75 else 0.55
	local bodyMaterial = if def.Material then Enum.Material[def.Material] else Enum.Material.SmoothPlastic

	-- Wheelie-König: der ganze Scooter steht auf dem Hinterrad.
	local tilt = CFrame.new()
	if def.Wheelie then
		tilt = CFrame.new(0, wheelRadius, 1.9) * CFrame.Angles(math.rad(28), 0, 0) * CFrame.new(0, -wheelRadius, -1.9)
	end

	local bodyParts = {} -- Teile, die eine Mutation umfärbt

	local function add(name, size, cf, color, material, shape)
		local p = Instance.new("Part")
		p.Name = name
		p.Size = size
		p.CFrame = tilt * cf
		p.Color = color
		p.Material = material or Enum.Material.SmoothPlastic
		p.TopSurface = Enum.SurfaceType.Smooth
		p.BottomSurface = Enum.SurfaceType.Smooth
		if shape then
			p.Shape = shape
		end
		p.Anchored = false
		p.CanCollide = false
		p.CanTouch = false
		p.CanQuery = false
		p.Massless = true
		p.Parent = model
		local weld = Instance.new("WeldConstraint")
		weld.Part0 = root
		weld.Part1 = p
		weld.Parent = p
		return p
	end

	local deckY = 0.75 + (wheelRadius - 0.55)

	-- Trittbrett
	table.insert(bodyParts, add("Deck", Vector3.new(1.5, 0.35, 4.0), CFrame.new(0, deckY, 0.1), body, bodyMaterial))
	add("Grip", Vector3.new(1.3, 0.05, 3.4), CFrame.new(0, deckY + 0.2, 0.2), dark)

	-- Räder (Zylinder liegen entlang der X-Achse, rollen also nach vorne)
	local wheelSize = Vector3.new(0.45, wheelRadius * 2, wheelRadius * 2)
	add("RearWheel", wheelSize, CFrame.new(0, wheelRadius, 1.9), rubber, nil, Enum.PartType.Cylinder)
	add("FrontWheel", wheelSize, CFrame.new(0, wheelRadius, -1.95), rubber, nil, Enum.PartType.Cylinder)
	add("RearHub", Vector3.new(0.5, 0.5, 0.5), CFrame.new(0, wheelRadius, 1.9), accent, nil, Enum.PartType.Cylinder)
	add("FrontHub", Vector3.new(0.5, 0.5, 0.5), CFrame.new(0, wheelRadius, -1.95), accent, nil, Enum.PartType.Cylinder)
	table.insert(
		bodyParts,
		add("Fender", Vector3.new(1.0, 0.15, 1.3), CFrame.new(0, wheelRadius * 2 + 0.1, 2.0), body, bodyMaterial)
	)

	-- Lenkstange, leicht nach hinten geneigt
	add("Neck", Vector3.new(0.5, 0.3, 0.6), CFrame.new(0, deckY + 0.1, -1.75), body, bodyMaterial)
	add("Stem", Vector3.new(0.35, 3.4, 0.35), CFrame.new(0, deckY + 1.9, -1.72) * CFrame.Angles(math.rad(7.8), 0, 0), dark)
	local barY = deckY + 3.6
	add("Handlebar", Vector3.new(2.6, 0.25, 0.25), CFrame.new(0, barY, -1.5), dark)
	add("GripL", Vector3.new(0.6, 0.35, 0.35), CFrame.new(-1.25, barY, -1.5), rubber)
	add("GripR", Vector3.new(0.6, 0.35, 0.35), CFrame.new(1.25, barY, -1.5), rubber)
	add("Light", Vector3.new(0.5, 0.35, 0.2), CFrame.new(0, deckY + 2.85, -1.8), Color3.fromRGB(255, 245, 200), Enum.Material.Neon)

	-- Leuchtstreifen und Unterboden-Licht für seltene Scooter
	if def.Neon then
		add("StripeL", Vector3.new(0.08, 0.14, 3.8), CFrame.new(-0.77, deckY, 0.1), accent, Enum.Material.Neon)
		add("StripeR", Vector3.new(0.08, 0.14, 3.8), CFrame.new(0.77, deckY, 0.1), accent, Enum.Material.Neon)
	end
	if rarity >= 3 then
		add("Glow", Vector3.new(1.2, 0.08, 3.6), CFrame.new(0, deckY - 0.22, 0.1), rgb(Config.Rarities[rarity].Color), Enum.Material.Neon)
	end

	-- Extras
	if def.Extra == "box" then
		table.insert(
			bodyParts,
			add("PizzaBox", Vector3.new(1.4, 1.0, 1.4), CFrame.new(0, wheelRadius * 2 + 0.7, 2.0), accent, nil)
		)
	elseif def.Extra == "flag" then
		add("FlagPole", Vector3.new(0.12, 3.0, 0.12), CFrame.new(0.5, deckY + 1.6, 2.0), dark)
		add("Flag", Vector3.new(0.06, 1.0, 1.0), CFrame.new(0.5, deckY + 2.6, 2.5), Color3.fromRGB(215, 30, 40))
		add("CrossV", Vector3.new(0.08, 0.6, 0.18), CFrame.new(0.5, deckY + 2.6, 2.5), Color3.new(1, 1, 1))
		add("CrossH", Vector3.new(0.08, 0.18, 0.6), CFrame.new(0.5, deckY + 2.6, 2.5), Color3.new(1, 1, 1))
	elseif def.Extra == "rocket" then
		local side = CFrame.Angles(0, math.rad(90), 0) -- Zylinder entlang Z
		add("Rocket", Vector3.new(2.2, 0.8, 0.8), CFrame.new(0, deckY + 0.8, 2.3) * side, accent, nil, Enum.PartType.Cylinder)
		add("Flame", Vector3.new(0.6, 0.55, 0.55), CFrame.new(0, deckY + 0.8, 3.6) * side, Color3.fromRGB(255, 160, 40), Enum.Material.Neon, Enum.PartType.Cylinder)
	elseif def.Extra == "crown" then
		local gold = Color3.fromRGB(255, 205, 40)
		add("CrownBase", Vector3.new(0.9, 0.3, 0.9), CFrame.new(0, barY + 0.4, -1.5), gold, Enum.Material.Foil)
		for i, offset in { Vector3.new(-0.3, 0, -0.3), Vector3.new(0.3, 0, -0.3), Vector3.new(-0.3, 0, 0.3), Vector3.new(0.3, 0, 0.3) } do
			add("Spike" .. i, Vector3.new(0.2, 0.4, 0.2), CFrame.new(Vector3.new(0, barY + 0.75, -1.5) + offset), gold, Enum.Material.Foil)
		end
	end

	-- Mutation einfärben
	if mut then
		for _, p in bodyParts do
			if mut.Rainbow then
				p.Material = Enum.Material.Neon
				CollectionService:AddTag(p, "Rainbow")
			elseif mut.Id == "diamant" then
				p.Color = rgb(mut.Color)
				p.Material = Enum.Material.Glass
				p.Transparency = 0.15
				p.Reflectance = 0.3
			else
				p.Color = rgb(mut.Color)
				p.Material = Enum.Material.Foil
				p.Reflectance = 0.2
			end
		end
		local sparkles = Instance.new("Sparkles")
		sparkles.SparkleColor = rgb(mut.Color)
		sparkles.Parent = root
	end

	-- Schild über dem Scooter: Name, Seltenheit, Preis oder Einkommen
	local gui = Instance.new("BillboardGui")
	gui.Name = "Info"
	gui.Size = UDim2.new(7, 0, 2.4, 0) -- in Studs: wird kleiner, je weiter weg
	gui.StudsOffset = Vector3.new(0, 5.9, 0)
	gui.MaxDistance = 45
	gui.Adornee = root
	gui.Parent = root

	local rarityDef = Config.Rarities[rarity]
	addLabel(gui, "NameLabel", 1, Color3.new(1, 1, 1)).Text = def.Name
	local rarityText = rarityDef.Name
	if mut then
		rarityText = mut.Name .. " · " .. rarityText
	end
	local rarityLabel = addLabel(gui, "RarityLabel", 2, rgb(rarityDef.Color))
	rarityLabel.Text = rarityText
	if rarity == 7 or (mut and mut.Rainbow) then
		CollectionService:AddTag(rarityLabel, "Rainbow")
	end
	addLabel(gui, "InfoLabel", 3, Color3.fromRGB(120, 255, 120))

	return model
end

function ScooterBuilder.setInfo(model: Model, text: string)
	local root = model.PrimaryPart
	local gui = root and root:FindFirstChild("Info")
	local label = gui and gui:FindFirstChild("InfoLabel")
	if label then
		label.Text = text
	end
end

return ScooterBuilder
