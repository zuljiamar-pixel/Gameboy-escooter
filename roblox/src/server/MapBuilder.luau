-- Baut die ganze Welt per Code: Wiese, Strasse, Trottoir, Laternen und
-- 8 Garagen (4 auf jeder Strassenseite). Man braucht also keine fertige Map.
--
-- Jede Garage hat ein eigenes Koordinatensystem (plot.CFrame): -Z zeigt zur
-- Strasse (Eingang), +Z nach hinten. Die Garage ist 56 breit und 60 tief.

local CollectionService = game:GetService("CollectionService")
local Lighting = game:GetService("Lighting")

local MapBuilder = {}

local PLOT_COUNT = 8
local PLOT_W = 56
local PLOT_D = 60
local STREET_LENGTH = 460
local STREET_Y = 0.2 -- Oberkante der Strasse
local FLOOR_Y = 0.5 -- Oberkante Trottoir und Garagenboden
local PAD_Y = 0.8 -- Oberkante Parkplatz

local PLOT_COLORS = {
	{ 255, 140, 140 },
	{ 255, 200, 120 },
	{ 250, 240, 130 },
	{ 150, 230, 140 },
	{ 130, 210, 255 },
	{ 170, 150, 255 },
	{ 240, 150, 230 },
	{ 200, 200, 200 },
}

local PAD_X = { -20, -10, 0, 10, 20 }
local PAD_ROWS = { 6, 22 }

local LAMP_NORMAL = Color3.fromRGB(255, 230, 170)
local LAMP_RUSH = Color3.fromRGB(255, 60, 40)

local function rgb(t)
	return Color3.fromRGB(t[1], t[2], t[3])
end

-- Erstellt ein verankertes Teil. "Parent" wird zuletzt gesetzt.
local function part(props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Material = Enum.Material.SmoothPlastic
	local parent = props.Parent
	for key, value in props do
		if key ~= "Parent" then
			p[key] = value
		end
	end
	p.Parent = parent
	return p
end

local function billboard(adornee, size, offset, textColor)
	local gui = Instance.new("BillboardGui")
	gui.Size = size
	gui.StudsOffset = offset
	gui.MaxDistance = 90
	gui.Adornee = adornee
	gui.Parent = adornee
	local label = Instance.new("TextLabel")
	label.BackgroundTransparency = 1
	label.Size = UDim2.fromScale(1, 1)
	label.Font = Enum.Font.FredokaOne
	label.TextScaled = true
	label.TextColor3 = textColor
	label.TextStrokeTransparency = 0.2
	label.Text = ""
	label.Parent = gui
	return label
end

local function surfaceLabel(partInstance, face)
	local gui = Instance.new("SurfaceGui")
	gui.Face = face
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 40
	gui.Parent = partInstance
	local label = Instance.new("TextLabel")
	label.BackgroundTransparency = 1
	label.Size = UDim2.fromScale(1, 1)
	label.Font = Enum.Font.FredokaOne
	label.TextScaled = true
	label.TextColor3 = Color3.new(1, 1, 1)
	label.TextStrokeTransparency = 0
	label.Text = ""
	label.Parent = gui
	return label
end

local function buildPlot(folder, index)
	local side = if index <= PLOT_COUNT / 2 then 1 else -1
	local column = (index - 1) % (PLOT_COUNT / 2)
	local cx = -105 + column * 70
	local cz = side * (18 + PLOT_D / 2)
	local cf = CFrame.new(cx, 0, cz)
	if side == -1 then
		cf = cf * CFrame.Angles(0, math.pi, 0)
	end

	local plotFolder = Instance.new("Folder")
	plotFolder.Name = "Garage" .. index
	plotFolder.Parent = folder

	local color = rgb(PLOT_COLORS[index])
	local wallColor = color:Lerp(Color3.new(0, 0, 0), 0.35)

	local function at(x, y, z)
		return cf * CFrame.new(x, y, z)
	end

	part({ Name = "Boden", Size = Vector3.new(PLOT_W, 1, PLOT_D), CFrame = at(0, 0, 0), Color = color, Parent = plotFolder })

	local wallH = 7
	local wallY = FLOOR_Y + wallH / 2
	local walls = {
		{ Vector3.new(PLOT_W, wallH, 1), at(0, wallY, PLOT_D / 2 - 0.5) },
		{ Vector3.new(1, wallH, PLOT_D), at(-PLOT_W / 2 + 0.5, wallY, 0) },
		{ Vector3.new(1, wallH, PLOT_D), at(PLOT_W / 2 - 0.5, wallY, 0) },
		{ Vector3.new(20, wallH, 1), at(-18, wallY, -PLOT_D / 2 + 0.5) },
		{ Vector3.new(20, wallH, 1), at(18, wallY, -PLOT_D / 2 + 0.5) },
	}
	for _, w in walls do
		part({ Name = "Wand", Size = w[1], CFrame = w[2], Color = wallColor, Material = Enum.Material.Brick, Parent = plotFolder })
	end

	-- Lasertor im Eingang: sichtbar und (für Fremde) fest, wenn abgeschlossen.
	local gate = part({
		Name = "Tor",
		Size = Vector3.new(16, wallH, 0.4),
		CFrame = at(0, wallY, -PLOT_D / 2 + 0.5),
		Color = Color3.fromRGB(255, 40, 40),
		Material = Enum.Material.Neon,
		Transparency = 1,
		CanCollide = false,
		CanQuery = false,
		CastShadow = false,
		Parent = plotFolder,
	})
	gate:SetAttribute("Locked", false)
	gate:SetAttribute("OwnerUserId", 0)
	CollectionService:AddTag(gate, "PlotGate")

	-- Schild über dem Eingang
	local sign = part({
		Name = "Schild",
		Size = Vector3.new(18, 3.5, 0.6),
		CFrame = at(0, FLOOR_Y + wallH + 1.75, -PLOT_D / 2 + 0.5),
		Color = Color3.fromRGB(60, 45, 35),
		Material = Enum.Material.Wood,
		Parent = plotFolder,
	})
	local signLabels = {
		surfaceLabel(sign, Enum.NormalId.Front),
		surfaceLabel(sign, Enum.NormalId.Back),
	}

	-- Schloss-Knopf gleich links nach dem Eingang
	local lockButton = part({
		Name = "Schloss",
		Size = Vector3.new(5, 0.4, 5),
		CFrame = at(-20, FLOOR_Y + 0.2, -24),
		Color = Color3.fromRGB(60, 220, 90),
		Material = Enum.Material.Neon,
		Parent = plotFolder,
	})
	local lockLabel = billboard(lockButton, UDim2.fromOffset(200, 50), Vector3.new(0, 3, 0), Color3.new(1, 1, 1))

	-- Parkplätze mit Kasse davor
	local pads = {}
	for _, z in PAD_ROWS do
		for _, x in PAD_X do
			local padPart = part({
				Name = "Parkplatz",
				Size = Vector3.new(8, 0.3, 8),
				CFrame = at(x, PAD_Y - 0.15, z),
				Color = Color3.fromRGB(235, 235, 240),
				Parent = plotFolder,
			})
			part({
				Name = "Ladekabel",
				Size = Vector3.new(0.6, 2.2, 0.6),
				CFrame = at(x + 3.4, PAD_Y + 1.1, z + 3.4),
				Color = Color3.fromRGB(40, 40, 45),
				Parent = plotFolder,
			})
			part({
				Name = "Ladelicht",
				Size = Vector3.new(0.7, 0.4, 0.7),
				CFrame = at(x + 3.4, PAD_Y + 2.3, z + 3.4),
				Color = Color3.fromRGB(80, 255, 120),
				Material = Enum.Material.Neon,
				Parent = plotFolder,
			})
			local collect = part({
				Name = "Kasse",
				Size = Vector3.new(6, 0.3, 2.5),
				CFrame = at(x, PAD_Y - 0.15, z - 5.5),
				Color = Color3.fromRGB(255, 215, 60),
				Material = Enum.Material.Neon,
				Parent = plotFolder,
			})
			local collectLabel = billboard(collect, UDim2.fromOffset(160, 40), Vector3.new(0, 2, 0), Color3.fromRGB(255, 240, 120))
			table.insert(pads, {
				Part = padPart,
				CFrame = at(x, PAD_Y, z),
				Collect = collect,
				CollectLabel = collectLabel,
				Scooter = nil,
				Reserved = nil,
				Stored = 0,
				LastCollect = 0,
			})
		end
	end

	return {
		Index = index,
		CFrame = cf,
		Color = color,
		Gate = gate,
		SignLabels = signLabels,
		LockButton = lockButton,
		LockLabel = lockLabel,
		Pads = pads,
		Owner = nil,
		LockedUntil = 0,
		LockReadyAt = 0,
		SpawnCFrame = at(0, FLOOR_Y + 3, -18) * CFrame.Angles(0, math.pi, 0),
		EjectCFrame = at(0, FLOOR_Y + 3, -36),
		EntranceOutside = at(0, FLOOR_Y, -34).Position,
		EntranceInside = at(0, FLOOR_Y, -24).Position,
	}
end

function MapBuilder.build()
	local folder = Instance.new("Folder")
	folder.Name = "Map"

	-- Licht und Himmel
	Lighting.ClockTime = 16.5
	Lighting.Brightness = 2
	Lighting.OutdoorAmbient = Color3.fromRGB(140, 140, 150)

	part({
		Name = "Wiese",
		Size = Vector3.new(560, 2, 320),
		Position = Vector3.new(0, -1, 0),
		Color = Color3.fromRGB(95, 170, 80),
		Material = Enum.Material.Grass,
		Parent = folder,
	})
	part({
		Name = "Strass",
		Size = Vector3.new(STREET_LENGTH, 0.4, 24),
		Position = Vector3.new(0, STREET_Y - 0.2, 0),
		Color = Color3.fromRGB(55, 55, 60),
		Material = Enum.Material.Asphalt,
		Parent = folder,
	})
	for x = -STREET_LENGTH / 2 + 7, STREET_LENGTH / 2 - 7, 14 do
		part({
			Name = "Mittellinie",
			Size = Vector3.new(7, 0.05, 0.6),
			Position = Vector3.new(x, STREET_Y + 0.02, 0),
			Color = Color3.new(1, 1, 1),
			CanCollide = false,
			Parent = folder,
		})
	end
	for _, z in { -15, 15 } do
		part({
			Name = "Trottoir",
			Size = Vector3.new(STREET_LENGTH, 1, 6),
			Position = Vector3.new(0, FLOOR_Y - 0.5, z),
			Color = Color3.fromRGB(175, 175, 170),
			Material = Enum.Material.Concrete,
			Parent = folder,
		})
	end

	-- Laternen (werden in der Stosszeit rot)
	local lamps = {}
	for x = -200, 200, 40 do
		for _, z in { -16.5, 16.5 } do
			local toStreet = if z > 0 then -1 else 1
			part({
				Name = "Laterne",
				Size = Vector3.new(0.6, 12, 0.6),
				Position = Vector3.new(x, FLOOR_Y + 6, z),
				Color = Color3.fromRGB(50, 50, 55),
				Material = Enum.Material.Metal,
				Parent = folder,
			})
			part({
				Name = "Arm",
				Size = Vector3.new(0.4, 0.4, 3.5),
				Position = Vector3.new(x, FLOOR_Y + 12, z + toStreet * 1.6),
				Color = Color3.fromRGB(50, 50, 55),
				Material = Enum.Material.Metal,
				Parent = folder,
			})
			local lamp = part({
				Name = "Lampe",
				Size = Vector3.new(1.6, 0.5, 1.6),
				Position = Vector3.new(x, FLOOR_Y + 11.7, z + toStreet * 3.2),
				Color = LAMP_NORMAL,
				Material = Enum.Material.Neon,
				CanCollide = false,
				Parent = folder,
			})
			local light = Instance.new("PointLight")
			light.Range = 28
			light.Brightness = 1.2
			light.Color = LAMP_NORMAL
			light.Parent = lamp
			table.insert(lamps, lamp)
		end
	end

	-- Startpunkt (danach werden alle in ihre Garage teleportiert)
	local spawn = Instance.new("SpawnLocation")
	spawn.Name = "Start"
	spawn.Anchored = true
	spawn.Neutral = true
	spawn.Duration = 0
	spawn.Size = Vector3.new(6, 1, 6)
	spawn.Position = Vector3.new(0, FLOOR_Y - 0.4, 15)
	spawn.Transparency = 1
	spawn.CanCollide = false
	spawn.Parent = folder

	local plots = {}
	for i = 1, PLOT_COUNT do
		plots[i] = buildPlot(folder, i)
	end

	local scooterFolder = Instance.new("Folder")
	scooterFolder.Name = "Scooter"
	scooterFolder.Parent = folder

	folder.Parent = workspace

	return {
		Folder = folder,
		ScooterFolder = scooterFolder,
		Plots = plots,
		Lamps = lamps,
		StreetY = STREET_Y,
		StreetHalfLength = STREET_LENGTH / 2 - 5,
		Lanes = {
			{ Z = -6, Dir = 1 },
			{ Z = 6, Dir = -1 },
		},
	}
end

function MapBuilder.isInPlot(plot, position: Vector3): boolean
	local p = plot.CFrame:PointToObjectSpace(position)
	return math.abs(p.X) < PLOT_W / 2 and math.abs(p.Z) < PLOT_D / 2 and p.Y > -5 and p.Y < 25
end

function MapBuilder.setRush(map, on: boolean)
	local color = if on then LAMP_RUSH else LAMP_NORMAL
	for _, lamp in map.Lamps do
		lamp.Color = color
		local light = lamp:FindFirstChildOfClass("PointLight")
		if light then
			light.Color = color
		end
	end
end

return MapBuilder
