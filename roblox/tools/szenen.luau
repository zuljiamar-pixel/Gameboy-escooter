-- Stellt im Nachbau-Roblox (tests/roblox_mock.luau) ein paar Spielszenen nach
-- und gibt sie als JSON aus. tools/vorschau/ zeichnet daraus Bilder.
-- Es läuft der echte Spielcode (Server und Client), nur die Grafik ist nachgebaut.
--
-- Vom Repo-Ordner aus:
--   roblox/tools/luaurun/target/release/luaurun run roblox/tools/szenen.luau > szenen.txt

local ROOT = "roblox/src/"

-- JSON ---------------------------------------------------------------------
local function encode(v): string
	local t = type(v)
	if t == "nil" then
		return "null"
	elseif t == "boolean" then
		return tostring(v)
	elseif t == "number" then
		if v == math.floor(v) and math.abs(v) < 1e15 then
			return string.format("%d", v)
		end
		return string.format("%.4f", v)
	elseif t == "string" then
		local s = v:gsub("\\", "\\\\"):gsub('"', '\\"'):gsub("\n", "\\n")
		return '"' .. s .. '"'
	elseif t == "table" then
		if #v > 0 or next(v) == nil then
			local parts = {}
			for _, x in ipairs(v) do
				table.insert(parts, encode(x))
			end
			return "[" .. table.concat(parts, ",") .. "]"
		end
		local parts = {}
		for k, x in v do
			table.insert(parts, encode(tostring(k)) .. ":" .. encode(x))
		end
		return "{" .. table.concat(parts, ",") .. "}"
	end
	error("kann " .. t .. " nicht als JSON schreiben")
end

-- Welt aufbauen ------------------------------------------------------------------
local function newWorld(view: string, presets)
	local Mock = requirePath("../tests/roblox_mock.luau")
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
	Mock.runScript(Mock.scriptInstance("Script", "Main", ROOT .. "server/Main.server.luau", server))
	Mock.advance(1)

	local W = { Mock = Mock, players = {}, extra = {} }
	W.Config = Mock.makeEnv(nil).require(shared.Config)
	for i, preset in presets do
		local id = 1000 + i
		if preset.data then
			Mock.dataStore["spieler_" .. id] = preset.data
		end
		local p = Mock.addPlayer(preset.name, id)
		Mock.spawnCharacter(p)
		Mock.advance(0.3)
		W.players[preset.name] = p
	end
	W.view = W.players[view]
	Mock.players.LocalPlayer = W.view
	Mock.runScript(Mock.scriptInstance("LocalScript", "Client", ROOT .. "client/Client.client.luau", nil))
	Mock.advance(0.2)
	return W
end

local function props(i)
	return rawget(i, "_props")
end
local function kids(i)
	return rawget(i, "_children")
end

local function plotOf(W, player)
	return W.Mock.workspace.Map:FindFirstChild("Garage" .. player:GetAttribute("PlotIndex"))
end

-- Punkt in Garagen-Koordinaten (x, z wie in MapBuilder) -> Welt
local function plotPoint(W, player, x, y, z)
	return (plotOf(W, player).Boden.CFrame * W.Mock.CFrame.new(x, y, z)).Position
end

local function closeHelp(W)
	for _, d in W.view.PlayerGui:GetDescendants() do
		if d.ClassName == "TextButton" and string.find(props(d).Text or "", "Los gahts") then
			d.Activated:Fire()
		end
	end
	W.Mock.advance(0.05)
end

-- Figur auf den Boden stellen (ground = Höhe der Füsse), Blick auf lookAt
local function place(W, player, ground, lookAt, riding)
	local V3, CF = W.Mock.Vector3, W.Mock.CFrame
	local hip = player.Character.Humanoid.HipHeight
	local center = ground + V3.new(0, hip + 1, 0)
	local target = V3.new(lookAt.X, center.Y, lookAt.Z)
	player.Character.HumanoidRootPart.CFrame = CF.lookAt(center, target)
	if riding then
		-- der Scooter hängt am Spieler (im Nachbau bewegt er sich nicht mit)
		for _, m in W.Mock.workspace.Map.Scooter:GetChildren() do
			if m:GetAttribute("State") == "Carried" then
				m.Root.CFrame = player.Character.HumanoidRootPart.CFrame * CF.new(0, -(hip + 1), 0)
			end
		end
	end
end

local function scooterOf(W, player, id)
	for _, m in W.Mock.workspace.Map.Scooter:GetChildren() do
		if m:GetAttribute("OwnerUserId") == player.UserId and m:GetAttribute("ScooterId") == id then
			return m
		end
	end
	return nil
end

-- Ausgabe ----------------------------------------------------------------------
local function cfData(cf)
	return { p = { cf.p.X, cf.p.Y, cf.p.Z }, r = cf.r }
end

local function color(c)
	return { c.R, c.G, c.B }
end

local function udim2(u, default)
	u = u or default
	return { u.X.Scale, u.X.Offset, u.Y.Scale, u.Y.Offset }
end

local function guiTree(inst)
	local p = props(inst)
	local node = {
		cls = inst.ClassName,
		name = p.Name,
		pos = udim2(p.Position, { X = { Scale = 0, Offset = 0 }, Y = { Scale = 0, Offset = 0 } }),
		size = udim2(p.Size, { X = { Scale = 0, Offset = 100 }, Y = { Scale = 0, Offset = 100 } }),
		anchor = if p.AnchorPoint then { p.AnchorPoint.X, p.AnchorPoint.Y } else { 0, 0 },
		bg = if p.BackgroundColor3 then color(p.BackgroundColor3) else { 1, 1, 1 },
		bgT = p.BackgroundTransparency or 0,
		visible = p.Visible ~= false,
		order = p.LayoutOrder or 0,
		children = {},
	}
	if inst.ClassName == "TextLabel" or inst.ClassName == "TextButton" then
		node.text = p.Text or ""
		node.textColor = if p.TextColor3 then color(p.TextColor3) else { 0, 0, 0 }
		node.textT = p.TextTransparency or 0
		node.strokeT = p.TextStrokeTransparency or 1
		node.font = if p.Font then p.Font.Name else "SourceSans"
		node.xAlign = if p.TextXAlignment then p.TextXAlignment.Name else "Center"
		node.yAlign = if p.TextYAlignment then p.TextYAlignment.Name else "Center"
		if rawget(inst, "_tags").Rainbow then
			node.textColor = { 1, 0.4, 0.9 }
		end
	end
	for _, child in kids(inst) do
		local cp = props(child)
		if child.ClassName == "UICorner" then
			node.corner = cp.CornerRadius.Offset
		elseif child.ClassName == "UIStroke" then
			node.stroke = { color = color(cp.Color), thickness = cp.Thickness or 1 }
		elseif child.ClassName == "UIListLayout" then
			node.list = {
				padding = if cp.Padding then cp.Padding.Offset else 0,
				halign = if cp.HorizontalAlignment then cp.HorizontalAlignment.Name else "Left",
			}
		elseif child.ClassName == "UIPadding" then
			local function off(u)
				return if u then u.Offset else 0
			end
			node.padding = { off(cp.PaddingLeft), off(cp.PaddingRight), off(cp.PaddingTop), off(cp.PaddingBottom) }
		elseif child.ClassName == "UISizeConstraint" then
			node.maxSize = { cp.MaxSize.X, cp.MaxSize.Y }
		elseif child.ClassName == "Frame" or child.ClassName == "TextLabel" or child.ClassName == "TextButton" then
			table.insert(node.children, guiTree(child))
		end
	end
	return node
end

-- Weltposition eines Teils (Scooter-Teile hängen am Root)
local function worldCF(part)
	local cf = props(part).CFrame
	local parent = props(part).Parent
	if parent and parent.ClassName == "Model" then
		local primary = props(parent).PrimaryPart
		if primary and primary ~= part then
			return props(primary).CFrame * cf
		end
	end
	return cf
end

local function isCharacterPart(W, inst)
	for _, p in W.players do
		if p.Parent and p.Character and inst:IsDescendantOf(p.Character) then
			return true
		end
	end
	return false
end

local function dump(W, name, opts)
	local Mock = W.Mock
	local scene = {
		name = name,
		camera = { pos = { opts.cam.X, opts.cam.Y, opts.cam.Z }, target = { opts.target.X, opts.target.Y, opts.target.Z }, fov = opts.fov or 70 },
		parts = {},
		billboards = {},
		signs = {},
		characters = {},
		prompt = opts.prompt,
		tool = opts.tool,
	}
	local rainbowHue = 0
	for _, d in Mock.workspace:GetDescendants() do
		local p = props(d)
		if d:IsA("BasePart") and not isCharacterPart(W, d) and (p.Transparency or 0) < 1 then
			local c = color(p.Color or Mock.Color3.new(0.6, 0.6, 0.6))
			if rawget(d, "_tags").Rainbow then
				rainbowHue += 1
				c = ({ { 1, 0.3, 0.3 }, { 1, 0.8, 0.2 }, { 0.3, 1, 0.4 }, { 0.3, 0.6, 1 }, { 0.8, 0.3, 1 } })[rainbowHue % 5 + 1]
			end
			table.insert(scene.parts, {
				cf = cfData(worldCF(d)),
				s = { p.Size.X, p.Size.Y, p.Size.Z },
				c = c,
				m = if p.Material then p.Material.Name else "Plastic",
				sh = if p.Shape then p.Shape.Name else "Block",
				t = p.Transparency or 0,
				refl = p.Reflectance or 0,
				name = p.Name,
			})
		elseif d.ClassName == "BillboardGui" then
			local adornee = p.Adornee or p.Parent
			local pos = worldCF(adornee).p + (p.StudsOffset or Mock.Vector3.new(0, 0, 0))
			local children = {}
			for _, child in kids(d) do
				if child.ClassName == "TextLabel" or child.ClassName == "Frame" then
					table.insert(children, guiTree(child))
				end
			end
			table.insert(scene.billboards, {
				pos = { pos.X, pos.Y, pos.Z },
				size = udim2(p.Size),
				maxDist = p.MaxDistance or 1000,
				top = p.AlwaysOnTop == true,
				children = children,
			})
		elseif d.ClassName == "SurfaceGui" then
			local part = p.Parent
			local label = kids(d)[1]
			table.insert(scene.signs, {
				cf = cfData(worldCF(part)),
				s = { props(part).Size.X, props(part).Size.Y, props(part).Size.Z },
				face = p.Face.Name,
				text = props(label).Text,
			})
		end
	end
	for pname, player in W.players do
		if player.Parent and player.Character then
			local hum = player.Character.Humanoid
			table.insert(scene.characters, {
				name = pname,
				cf = cfData(player.Character.HumanoidRootPart.CFrame),
				hip = hum.HipHeight,
				glove = opts.gloves and opts.gloves[pname] or false,
				fall = hum.PlatformStand,
			})
		end
	end
	if opts.ui ~= false then
		local gui = W.view.PlayerGui:FindFirstChild("ScooterKlauUI")
		local roots = {}
		for _, child in kids(gui) do
			table.insert(roots, guiTree(child))
		end
		scene.ui = roots
	end
	print("SZENE " .. encode(scene))
end

-- Szenen ---------------------------------------------------------------------------
local V3 = nil

-- 1) Start: Hilfe-Fenster
do
	local W = newWorld("Anna", { { name = "Anna" }, { name = "Ben" } })
	V3 = W.Mock.Vector3
	local anna = W.players.Anna
	place(W, anna, plotPoint(W, anna, 0, 0.5, -16), plotPoint(W, anna, 0, 0.5, 20))
	dump(W, "1_hilfe", {
		cam = plotPoint(W, anna, 0, 9, -30),
		target = plotPoint(W, anna, 0, 2, 4),
		tool = { name = "Schubser", equipped = false },
	})
end

-- 2) Eigene Garage mit Geld bei den Kassen
do
	local W = newWorld("Anna", {
		{
			name = "Anna",
			data = {
				Money = 8420,
				Rebirths = 0,
				Scooters = {
					{ Id = "neonglider" },
					{ Id = "pizzakurier", Mut = "gold" },
					{ Id = "turbotrotti" },
					{ Id = "offroad" },
					{ Id = "stadtflitzer" },
					{ Id = "pendler" },
					{ Id = "bergkoenig" },
					{ Id = "rostlaube" },
				},
			},
		},
		{ name = "Ben" },
	})
	closeHelp(W)
	W.Mock.advance(14)
	local anna = W.players.Anna
	place(W, anna, plotPoint(W, anna, 10, 0.8, 0.5), plotPoint(W, anna, 10, 0.8, 6))
	-- eine Kasse einsammeln: "+Fr. ..." schwebt
	for _, part in plotOf(W, anna):GetChildren() do
		if part.Name == "Kasse" then
			local pos = part.Position
			local local_ = plotOf(W, anna).Boden.CFrame:PointToObjectSpace(pos)
			if math.abs(local_.X - 10) < 0.1 and math.abs(local_.Z - 0.5) < 0.1 then
				part.Touched:Fire(anna.Character.HumanoidRootPart)
			end
		end
	end
	W.Mock.advance(0.05)
	dump(W, "2_garage", {
		cam = plotPoint(W, anna, 6, 20, -26),
		target = plotPoint(W, anna, 0, 0, 12),
		fov = 65,
		tool = { name = "Schubser", equipped = false },
	})
end

-- 3) Auf der Strasse kaufen
do
	local W = newWorld("Anna", {
		{ name = "Anna", data = { Money = 1250, Rebirths = 0, Scooters = { { Id = "pendler" }, { Id = "stadtflitzer" } } } },
		{ name = "Ben" },
	})
	closeHelp(W)
	W.Mock.advance(3)
	local anna = W.players.Anna
	local best
	for _, m in W.Mock.workspace.Map.Scooter:GetChildren() do
		if m:GetAttribute("State") == "Street" then
			local pos = m.Root.Position
			local def = W.Config.getScooter(m:GetAttribute("ScooterId"))
			if pos.X > -120 and pos.X < 60 and pos.Z < 0 and def.Rarity >= 2 and def.Price <= 1250 then
				best = m
			end
		end
	end
	if not best then
		for _, m in W.Mock.workspace.Map.Scooter:GetChildren() do
			local pos = m.Root.Position
			if m:GetAttribute("State") == "Street" and pos.Z < 0 and math.abs(pos.X) < 150 then
				best = m
			end
		end
	end
	local spos = best.Root.Position
	place(W, anna, V3.new(spos.X - 3, 0.2, spos.Z + 2.5), spos)
	local prompt = best.Root.PromptAttachment.BuyPrompt
	dump(W, "3_kaufe", {
		cam = V3.new(spos.X - 11, 5.5, spos.Z - 9),
		target = V3.new(spos.X - 1, 2, spos.Z + 0.5),
		fov = 60,
		prompt = {
			pos = { spos.X, spos.Y + 2.5, spos.Z },
			action = prompt.ActionText,
			object = prompt.ObjectText,
		},
		tool = { name = "Schubser", equipped = false },
	})
end

-- 4) Klauen: Ben fährt mit Annas Scooter davon, Anna jagt ihn
do
	local W = newWorld("Ben", {
		{
			name = "Anna",
			data = { Money = 30000, Rebirths = 0, Scooters = { { Id = "turbotrotti" }, { Id = "neonglider" }, { Id = "offroad" } } },
		},
		{ name = "Ben", data = { Money = 2100, Rebirths = 0, Scooters = { { Id = "pendler" }, { Id = "stadtflitzer" } } } },
	})
	closeHelp(W)
	local anna, ben = W.players.Anna, W.players.Ben
	local target = scooterOf(W, anna, "turbotrotti")
	ben.Character.HumanoidRootPart.CFrame = W.Mock.CFrame.new(target.Root.Position + V3.new(1, 3, 0))
	target.Root.PromptAttachment.StealPrompt.Triggered:Fire(ben)
	place(W, ben, V3.new(-70, 0.2, 8), V3.new(-50, 0.2, 9), true)
	W.Mock.advance(4.5)
	place(W, ben, V3.new(-70, 0.2, 8), V3.new(-50, 0.2, 9), true)
	place(W, anna, V3.new(-76.5, 0.2, 9.5), V3.new(-70, 0.2, 8))
	dump(W, "4_klaue", {
		cam = V3.new(-79, 7, -4),
		target = V3.new(-71.5, 2.2, 8.5),
		fov = 60,
		gloves = { Anna = true },
		tool = { name = "Schubser", equipped = false },
	})
end

-- 5) Abgeschlossene Garage
do
	local W = newWorld("Anna", {
		{ name = "Anna", data = { Money = 900, Rebirths = 0, Scooters = { { Id = "pendler" } } } },
		{
			name = "Ben",
			data = {
				Money = 52000,
				Rebirths = 1,
				Scooters = { { Id = "blitz3000" }, { Id = "bergkoenig" }, { Id = "turbotrotti", Mut = "diamant" }, { Id = "offroad" } },
			},
		},
	})
	closeHelp(W)
	local anna, ben = W.players.Anna, W.players.Ben
	place(W, ben, plotPoint(W, ben, -20, 0.5, -24), plotPoint(W, ben, 0, 0.5, -30))
	plotOf(W, ben).Schloss.Touched:Fire(ben.Character.HumanoidRootPart)
	W.Mock.advance(3)
	place(W, anna, plotPoint(W, ben, 1, 0.5, -36), plotPoint(W, ben, 0, 0.5, 0))
	scooterOf(W, ben, "blitz3000").Root.PromptAttachment.StealPrompt.Triggered:Fire(anna)
	W.Mock.advance(0.3)
	dump(W, "5_abgschlosse", {
		cam = plotPoint(W, ben, -6, 9, -50),
		target = plotPoint(W, ben, 0, 3, -18),
		fov = 65,
		tool = { name = "Schubser", equipped = true },
		gloves = { Anna = true },
	})
end

-- 6) Stosszyt
do
	local W = newWorld("Clara", {
		{ name = "Anna", data = { Money = 5000, Rebirths = 0, Scooters = { { Id = "neonglider" }, { Id = "pendler" } } } },
		{ name = "Ben", data = { Money = 5000, Rebirths = 0, Scooters = { { Id = "offroad" } } } },
		{ name = "Clara", data = { Money = 18800, Rebirths = 0, Scooters = { { Id = "turbotrotti" }, { Id = "stadtflitzer" } } } },
	})
	closeHelp(W)
	W.Mock.advance(W.Config.RUSH_EVERY - W.Mock.clock + 12)
	local clara = W.players.Clara
	place(W, clara, V3.new(12, 0.5, -14.5), V3.new(-30, 0.5, -8))
	place(W, W.players.Ben, V3.new(-12, 0.5, -15), V3.new(-12, 0.5, 0))
	dump(W, "6_stosszyt", {
		cam = V3.new(24, 6.5, -10.5),
		target = V3.new(-30, 2.5, 3),
		fov = 65,
		tool = { name = "Schubser", equipped = false },
	})
end

-- 7) Übersicht von oben (ohne Bildschirm-Anzeigen)
do
	local W = newWorld("Anna", {
		{ name = "Anna", data = { Money = 5000, Rebirths = 0, Scooters = { { Id = "neonglider" }, { Id = "pendler" }, { Id = "pizzakurier" }, { Id = "rostlaube" } } } },
		{ name = "Ben", data = { Money = 5000, Rebirths = 0, Scooters = { { Id = "offroad" }, { Id = "stadtflitzer" }, { Id = "bergkoenig" } } } },
		{ name = "Clara", data = { Money = 5000, Rebirths = 0, Scooters = { { Id = "turbotrotti" }, { Id = "goldflitzer" } } } },
		{ name = "Dario", data = { Money = 5000, Rebirths = 0, Scooters = { { Id = "pendler" }, { Id = "rostlaube" } } } },
	})
	W.Mock.advance(10)
	dump(W, "7_uebersicht", {
		cam = V3.new(60, 70, -95),
		target = V3.new(-30, 0, 20),
		fov = 55,
		ui = false,
	})
end
