-- Ein kleines Nachbau-Roblox für Tests ohne Roblox Studio.
-- Es kann nur, was Scooter-Klau braucht: Instanzen mit Eigenschaften,
-- Signale, task.wait/spawn/delay mit einer virtuellen Uhr, Vector3/CFrame,
-- TweenService, CollectionService und einen DataStore im Speicher.
--
-- Wichtig: Unbekannte Eigenschaften und Enum-Werte lösen einen Fehler aus,
-- genau wie in Roblox. So findet der Test Tippfehler, die in Studio das
-- ganze Skript abbrechen würden.

local Mock = {}
Mock.clock = 0
Mock.errors = {}
Mock.clientEvents = {} -- [player] = Liste {name, args}

local function report(err)
	table.insert(Mock.errors, err)
	print("SKRIPTFEHLER: " .. tostring(err))
end

-- Enums ------------------------------------------------------------------
local KNOWN_ENUMS = {
	Font = { "FredokaOne", "GothamMedium", "GothamBold", "SourceSans" },
	Material = {
		"SmoothPlastic", "Plastic", "Neon", "Foil", "Glass", "Brick", "Wood", "Grass",
		"Asphalt", "Concrete", "Metal", "CorrodedMetal",
	},
	PartType = { "Ball", "Block", "Cylinder" },
	SurfaceType = { "Smooth" },
	NormalId = { "Front", "Back", "Top", "Bottom", "Left", "Right" },
	SurfaceGuiSizingMode = { "PixelsPerStud", "FixedSize" },
	HumanoidRigType = { "R15", "R6" },
	HumanoidStateType = { "GettingUp", "FallingDown", "Jumping", "Freefall", "Physics" },
	PlaybackState = { "Completed", "Cancelled", "Playing" },
	EasingStyle = { "Linear", "Quad", "Sine", "Back" },
	EasingDirection = { "Out", "In", "InOut" },
	ProximityPromptStyle = { "Default", "Custom" },
	ZIndexBehavior = { "Sibling", "Global" },
	SortOrder = { "LayoutOrder", "Name" },
	HorizontalAlignment = { "Left", "Center", "Right" },
	TextXAlignment = { "Left", "Center", "Right" },
	TextYAlignment = { "Top", "Center", "Bottom" },
	KeyCode = { "E", "F" },
}
local enumCache = {}
Mock.Enum = setmetatable({}, {
	__index = function(_, group)
		local names = KNOWN_ENUMS[group]
		if not names then
			error("Unbekannter Enum: Enum." .. tostring(group), 2)
		end
		if not enumCache[group] then
			local items = {}
			for _, name in names do
				items[name] = setmetatable({ Name = name, EnumType = group }, {
					__tostring = function()
						return "Enum." .. group .. "." .. name
					end,
				})
			end
			enumCache[group] = setmetatable({}, {
				__index = function(_, name)
					local item = items[name]
					if not item then
						error("Unbekannter Enum-Wert: Enum." .. group .. "." .. tostring(name), 2)
					end
					return item
				end,
			})
		end
		return enumCache[group]
	end,
})

-- Vector3 ----------------------------------------------------------------
local V3 = {}
local Vector3 = {}
local function v3(x, y, z)
	return setmetatable({ X = x or 0, Y = y or 0, Z = z or 0 }, V3)
end
Vector3.new = v3
V3.__index = function(v, key)
	if key == "Magnitude" then
		return math.sqrt(v.X * v.X + v.Y * v.Y + v.Z * v.Z)
	elseif key == "Unit" then
		local m = math.sqrt(v.X * v.X + v.Y * v.Y + v.Z * v.Z)
		return v3(v.X / m, v.Y / m, v.Z / m)
	elseif key == "Dot" then
		return function(a, b)
			return a.X * b.X + a.Y * b.Y + a.Z * b.Z
		end
	elseif key == "Cross" then
		return function(a, b)
			return v3(a.Y * b.Z - a.Z * b.Y, a.Z * b.X - a.X * b.Z, a.X * b.Y - a.Y * b.X)
		end
	end
	error("Vector3 hat kein " .. tostring(key), 2)
end
V3.__add = function(a, b)
	return v3(a.X + b.X, a.Y + b.Y, a.Z + b.Z)
end
V3.__sub = function(a, b)
	return v3(a.X - b.X, a.Y - b.Y, a.Z - b.Z)
end
V3.__mul = function(a, b)
	if type(a) == "number" then
		return v3(a * b.X, a * b.Y, a * b.Z)
	elseif type(b) == "number" then
		return v3(a.X * b, a.Y * b, a.Z * b)
	end
	return v3(a.X * b.X, a.Y * b.Y, a.Z * b.Z)
end
V3.__div = function(a, b)
	return v3(a.X / b, a.Y / b, a.Z / b)
end
V3.__unm = function(a)
	return v3(-a.X, -a.Y, -a.Z)
end
V3.__eq = function(a, b)
	return a.X == b.X and a.Y == b.Y and a.Z == b.Z
end
V3.__tostring = function(v)
	return string.format("(%.2f, %.2f, %.2f)", v.X, v.Y, v.Z)
end
Mock.Vector3 = Vector3

-- CFrame (Position + 3x3 Rotationsmatrix, zeilenweise) ---------------------
local CF = {}
local CFrame = {}
local IDENTITY = { 1, 0, 0, 0, 1, 0, 0, 0, 1 }
local function cf(p, r)
	return setmetatable({ p = p, r = r or IDENTITY }, CF)
end
local function matMul(a, b)
	local out = {}
	for i = 0, 2 do
		for j = 0, 2 do
			local s = 0
			for k = 0, 2 do
				s += a[i * 3 + k + 1] * b[k * 3 + j + 1]
			end
			out[i * 3 + j + 1] = s
		end
	end
	return out
end
local function matVec(r, v)
	return v3(r[1] * v.X + r[2] * v.Y + r[3] * v.Z, r[4] * v.X + r[5] * v.Y + r[6] * v.Z, r[7] * v.X + r[8] * v.Y + r[9] * v.Z)
end
local function matTVec(r, v)
	return v3(r[1] * v.X + r[4] * v.Y + r[7] * v.Z, r[2] * v.X + r[5] * v.Y + r[8] * v.Z, r[3] * v.X + r[6] * v.Y + r[9] * v.Z)
end
function CFrame.new(x, y, z)
	if x == nil then
		return cf(v3(0, 0, 0))
	elseif type(x) == "table" then
		return cf(x)
	end
	return cf(v3(x, y, z))
end
function CFrame.Angles(rx, ry, rz)
	local cx, sx = math.cos(rx), math.sin(rx)
	local cy, sy = math.cos(ry), math.sin(ry)
	local cz, sz = math.cos(rz), math.sin(rz)
	local mx = { 1, 0, 0, 0, cx, -sx, 0, sx, cx }
	local my = { cy, 0, sy, 0, 1, 0, -sy, 0, cy }
	local mz = { cz, -sz, 0, sz, cz, 0, 0, 0, 1 }
	return cf(v3(0, 0, 0), matMul(matMul(mx, my), mz))
end
function CFrame.lookAt(at, target)
	local look = (target - at).Unit
	local right = look:Cross(v3(0, 1, 0)).Unit
	local up = right:Cross(look)
	-- Spalten: X = right, Y = up, Z = -look
	return cf(at, { right.X, up.X, -look.X, right.Y, up.Y, -look.Y, right.Z, up.Z, -look.Z })
end
CF.__index = function(c, key)
	if key == "Position" then
		return c.p
	elseif key == "LookVector" then
		return v3(-c.r[3], -c.r[6], -c.r[9])
	elseif key == "RightVector" then
		return v3(c.r[1], c.r[4], c.r[7])
	elseif key == "UpVector" then
		return v3(c.r[2], c.r[5], c.r[8])
	elseif key == "X" then
		return c.p.X
	elseif key == "Y" then
		return c.p.Y
	elseif key == "Z" then
		return c.p.Z
	elseif key == "PointToObjectSpace" then
		return function(self, v)
			return matTVec(self.r, v - self.p)
		end
	end
	error("CFrame hat kein " .. tostring(key), 2)
end
CF.__mul = function(a, b)
	if getmetatable(b) == V3 then
		return matVec(a.r, b) + a.p
	end
	return cf(matVec(a.r, b.p) + a.p, matMul(a.r, b.r))
end
CF.__tostring = function(c)
	return "CFrame" .. tostring(c.p)
end
Mock.CFrame = CFrame

-- Weitere Datentypen -------------------------------------------------------
local C3 = {}
C3.__index = function(c, key)
	if key == "Lerp" then
		return function(a, b, t)
			return setmetatable({ R = a.R + (b.R - a.R) * t, G = a.G + (b.G - a.G) * t, B = a.B + (b.B - a.B) * t }, C3)
		end
	end
	error("Color3 hat kein " .. tostring(key), 2)
end
local function c3(r, g, b)
	return setmetatable({ R = r, G = g, B = b }, C3)
end
Mock.Color3 = {
	new = function(r, g, b)
		return c3(r or 0, g or 0, b or 0)
	end,
	fromRGB = function(r, g, b)
		assert(type(r) == "number" and type(g) == "number" and type(b) == "number", "Color3.fromRGB braucht 3 Zahlen")
		return c3(r / 255, g / 255, b / 255)
	end,
	fromHSV = function(h, s, v)
		return c3(h, s, v)
	end,
}
Mock.UDim = {
	new = function(s, o)
		return { Scale = s, Offset = o }
	end,
}
Mock.UDim2 = {
	new = function(xs, xo, ys, yo)
		return { X = { Scale = xs, Offset = xo }, Y = { Scale = ys, Offset = yo } }
	end,
	fromOffset = function(x, y)
		return { X = { Scale = 0, Offset = x }, Y = { Scale = 0, Offset = y } }
	end,
	fromScale = function(x, y)
		return { X = { Scale = x, Offset = 0 }, Y = { Scale = y, Offset = 0 } }
	end,
}
Mock.Vector2 = {
	new = function(x, y)
		return { X = x, Y = y }
	end,
}
Mock.TweenInfo = {
	new = function(time, style, direction)
		return { Time = time or 1, EasingStyle = style, EasingDirection = direction }
	end,
}
local seed = 12345
Mock.Random = {
	new = function()
		local obj = {}
		local function nextRaw()
			seed = (seed * 1103515245 + 12345) % 2147483648
			return seed / 2147483648
		end
		function obj:NextNumber(min, max)
			min = min or 0
			max = max or 1
			return min + (max - min) * nextRaw()
		end
		function obj:NextInteger(min, max)
			return min + math.floor(nextRaw() * (max - min + 1))
		end
		return obj
	end,
}

-- Aufgaben mit virtueller Uhr ----------------------------------------------
local sleeping = {} -- {co, wake, args}

local function resume(co, ...)
	local ok, err = coroutine.resume(co, ...)
	if not ok then
		report(debug.traceback(co, tostring(err)))
	end
end

local task = {}
function task.spawn(f, ...)
	local co = if type(f) == "thread" then f else coroutine.create(f)
	resume(co, ...)
	return co
end
function task.defer(f, ...)
	local co = if type(f) == "thread" then f else coroutine.create(f)
	table.insert(sleeping, { co = co, wake = Mock.clock, args = table.pack(...) })
	return co
end
function task.delay(t, f, ...)
	local co = coroutine.create(f)
	table.insert(sleeping, { co = co, wake = Mock.clock + (t or 0), args = table.pack(...) })
	return co
end
function task.wait(t)
	local co = coroutine.running()
	table.insert(sleeping, { co = co, wake = Mock.clock + (t or 0), args = table.pack() })
	coroutine.yield()
	return t or 0
end
Mock.task = task

-- Signale -----------------------------------------------------------------
local function newSignal()
	local signal = { handlers = {} }
	function signal:Connect(f)
		local entry = { f = f }
		table.insert(self.handlers, entry)
		return {
			Disconnect = function()
				entry.dead = true
			end,
		}
	end
	function signal:Fire(...)
		for _, entry in table.clone(self.handlers) do
			if not entry.dead then
				task.spawn(entry.f, ...)
			end
		end
	end
	return signal
end
Mock.newSignal = newSignal

-- Klassen ------------------------------------------------------------------
local SUPER = {
	BasePart = "PVInstance",
	Part = "BasePart",
	SpawnLocation = "Part",
	Model = "PVInstance",
	PVInstance = "Instance",
	GuiObject = "Instance",
	Frame = "GuiObject",
	TextLabel = "GuiObject",
	TextButton = "GuiObject",
	LayerCollector = "Instance",
	ScreenGui = "LayerCollector",
	BillboardGui = "LayerCollector",
	SurfaceGui = "LayerCollector",
	Script = "LuaSourceContainer",
	LocalScript = "Script",
	ModuleScript = "LuaSourceContainer",
	LuaSourceContainer = "Instance",
}

local PROPS = {
	Instance = { "Name", "Parent", "Archivable" },
	PVInstance = {},
	BasePart = {
		"Anchored", "CanCollide", "CanTouch", "CanQuery", "Massless", "CastShadow", "Size", "CFrame", "Position",
		"Color", "Material", "Transparency", "Reflectance", "TopSurface", "BottomSurface",
		"AssemblyLinearVelocity", "AssemblyAngularVelocity", "Locked",
	},
	Part = { "Shape" },
	SpawnLocation = { "Neutral", "Duration", "Enabled" },
	Model = { "PrimaryPart" },
	Folder = {},
	Attachment = { "Position", "CFrame" },
	ProximityPrompt = {
		"ActionText", "ObjectText", "HoldDuration", "MaxActivationDistance", "RequiresLineOfSight", "Style",
		"Enabled", "KeyboardKeyCode", "UIOffset",
	},
	LayerCollector = { "Enabled", "ResetOnSpawn", "ZIndexBehavior" },
	ScreenGui = { "IgnoreGuiInset", "DisplayOrder" },
	BillboardGui = { "Size", "StudsOffset", "MaxDistance", "Adornee", "AlwaysOnTop", "LightInfluence" },
	SurfaceGui = { "Face", "SizingMode", "PixelsPerStud", "Adornee", "LightInfluence" },
	GuiObject = {
		"BackgroundTransparency", "BackgroundColor3", "Size", "Position", "AnchorPoint", "Visible", "LayoutOrder",
		"ZIndex", "BorderSizePixel", "Rotation",
	},
	TextLabel = {
		"Font", "TextScaled", "TextColor3", "TextStrokeTransparency", "TextStrokeColor3", "Text", "TextWrapped",
		"TextXAlignment", "TextYAlignment", "TextTransparency", "TextSize", "RichText",
	},
	TextButton = {
		"Font", "TextScaled", "TextColor3", "TextStrokeTransparency", "Text", "TextWrapped", "TextXAlignment",
		"TextYAlignment", "TextTransparency", "TextSize", "AutoButtonColor",
	},
	Frame = {},
	UICorner = { "CornerRadius" },
	UIStroke = { "Color", "Thickness", "Transparency", "ApplyStrokeMode" },
	UIListLayout = { "Padding", "SortOrder", "HorizontalAlignment", "VerticalAlignment", "FillDirection" },
	UIPadding = { "PaddingLeft", "PaddingRight", "PaddingTop", "PaddingBottom" },
	UISizeConstraint = { "MaxSize", "MinSize" },
	PointLight = { "Range", "Brightness", "Color", "Shadows" },
	Sparkles = { "SparkleColor", "Enabled" },
	WeldConstraint = { "Part0", "Part1", "Enabled" },
	Tool = { "ToolTip", "CanBeDropped", "Grip", "RequiresHandle" },
	NumberValue = { "Value" },
	IntValue = { "Value" },
	RemoteEvent = {},
	LuaSourceContainer = {},
	Script = {},
	LocalScript = {},
	ModuleScript = {},
	Humanoid = { "WalkSpeed", "HipHeight", "Health", "MaxHealth", "RigType", "PlatformStand" },
	Player = { "UserId", "DisplayName", "Character" },
	Backpack = {},
	PlayerGui = {},
	Lighting = { "ClockTime", "Brightness", "OutdoorAmbient" },
	Players = { "LocalPlayer" },
	Workspace = { "CurrentCamera" },
	Camera = { "ViewportSize", "CFrame", "FieldOfView" },
	DataModel = {},
	ReplicatedStorage = {},
	ServerScriptService = {},
	RunService = {},
	TweenService = {},
	CollectionService = {},
	DataStoreService = {},
}

local EVENTS = {
	BasePart = { "Touched" },
	ProximityPrompt = { "Triggered" },
	Tool = { "Activated" },
	TextButton = { "Activated" },
	RemoteEvent = { "OnServerEvent", "OnClientEvent" },
	Players = { "PlayerAdded", "PlayerRemoving" },
	Player = { "CharacterAdded" },
	RunService = { "Heartbeat", "RenderStepped" },
}

local propSet, eventSet = {}, {}
local function chain(className)
	local list = {}
	local c = className
	while c do
		table.insert(list, c)
		c = SUPER[c] or (if c ~= "Instance" then "Instance" else nil)
	end
	return list
end
local function classInfo(className)
	if not propSet[className] then
		if PROPS[className] == nil then
			error("Mock kennt die Klasse " .. className .. " nicht", 3)
		end
		local props, events = {}, {}
		for _, c in chain(className) do
			for _, p in PROPS[c] or {} do
				props[p] = true
			end
			for _, e in EVENTS[c] or {} do
				events[e] = true
			end
		end
		propSet[className], eventSet[className] = props, events
	end
	return propSet[className], eventSet[className]
end

local DEFAULTS = {
	Part = function()
		return {
			Anchored = false,
			CanCollide = true,
			CanTouch = true,
			Size = v3(4, 1.2, 2),
			CFrame = CFrame.new(),
			Transparency = 0,
			Massless = false,
		}
	end,
	ProximityPrompt = function()
		return { Enabled = true, HoldDuration = 0 }
	end,
	Humanoid = function()
		return {
			WalkSpeed = 16,
			HipHeight = 2,
			Health = 100,
			MaxHealth = 100,
			RigType = Mock.Enum.HumanoidRigType.R15,
			PlatformStand = false,
		}
	end,
}
DEFAULTS.SpawnLocation = DEFAULTS.Part

local Inst = {}
local methods = {}
local dataModel -- wird unten gesetzt
local tagged = {} -- [tag] = {[inst] = true}
local tagSignals = {} -- [tag] = signal

local function isInGame(inst)
	local p = inst
	while p do
		if p == dataModel then
			return true
		end
		p = rawget(p, "_props").Parent
	end
	return false
end

local function fireTagsRecursive(inst)
	for tag in rawget(inst, "_tags") do
		if tagSignals[tag] then
			tagSignals[tag]:Fire(inst)
		end
	end
	for _, child in rawget(inst, "_children") do
		fireTagsRecursive(child)
	end
end

local function newInstance(className)
	local props, events = classInfo(className)
	local self = setmetatable({
		ClassName = className,
		_props = if DEFAULTS[className] then DEFAULTS[className]() else {},
		_children = {},
		_attributes = {},
		_attrSignals = {},
		_events = {},
		_tags = {},
		_destroyed = false,
		_propSet = props,
		_eventSet = events,
	}, Inst)
	rawget(self, "_props").Name = className
	return self
end

Inst.__index = function(self, key)
	local props = rawget(self, "_props")
	if key == "Position" and rawget(self, "_propSet").CFrame and self.ClassName ~= "Attachment" then
		return props.CFrame.p
	end
	if rawget(self, "_propSet")[key] then
		return props[key]
	end
	if methods[key] then
		return methods[key]
	end
	if rawget(self, "_eventSet")[key] then
		local ev = rawget(self, "_events")
		ev[key] = ev[key] or newSignal()
		return ev[key]
	end
	for _, child in rawget(self, "_children") do
		if rawget(child, "_props").Name == key then
			return child
		end
	end
	error(tostring(key) .. " is not a valid member of " .. self.ClassName .. " \"" .. tostring(props.Name) .. "\"", 2)
end

Inst.__newindex = function(self, key, value)
	local props = rawget(self, "_props")
	if not rawget(self, "_propSet")[key] then
		error("Ungültige Eigenschaft '" .. tostring(key) .. "' für " .. self.ClassName, 2)
	end
	if key == "Parent" then
		if rawget(self, "_destroyed") then
			error("The Parent property of " .. tostring(props.Name) .. " is locked", 2)
		end
		local old = props.Parent
		if old then
			local list = rawget(old, "_children")
			local i = table.find(list, self)
			if i then
				table.remove(list, i)
			end
		end
		props.Parent = value
		if value then
			table.insert(rawget(value, "_children"), self)
			if isInGame(self) and not (old and isInGame(old)) then
				fireTagsRecursive(self)
			end
		end
		return
	end
	if key == "Position" and props.CFrame and self.ClassName ~= "Attachment" then
		local r = props.CFrame.r
		props.CFrame = cf(value, r)
		return
	end
	props[key] = value
	local sig = rawget(self, "_propSignals")
	if sig and sig[key] then
		sig[key]:Fire()
	end
end

Inst.__tostring = function(self)
	return rawget(self, "_props").Name
end

function methods.IsA(self, className)
	for _, c in chain(self.ClassName) do
		if c == className then
			return true
		end
	end
	return false
end
function methods.FindFirstChild(self, name)
	for _, child in rawget(self, "_children") do
		if rawget(child, "_props").Name == name then
			return child
		end
	end
	return nil
end
function methods.WaitForChild(self, name, timeout)
	local child = methods.FindFirstChild(self, name)
	if not child and timeout == nil then
		error("Unendliches Warten auf " .. name .. " in " .. tostring(self), 2)
	end
	return child
end
function methods.FindFirstChildOfClass(self, className)
	for _, child in rawget(self, "_children") do
		if child.ClassName == className then
			return child
		end
	end
	return nil
end
function methods.GetChildren(self)
	return table.clone(rawget(self, "_children"))
end
function methods.IsDescendantOf(self, ancestor)
	local p = rawget(self, "_props").Parent
	while p do
		if p == ancestor then
			return true
		end
		p = rawget(p, "_props").Parent
	end
	return false
end
function methods.GetDescendants(self)
	local out = {}
	local function walk(inst)
		for _, child in rawget(inst, "_children") do
			table.insert(out, child)
			walk(child)
		end
	end
	walk(self)
	return out
end
function methods.Destroy(self)
	if rawget(self, "_destroyed") then
		return
	end
	for _, child in table.clone(rawget(self, "_children")) do
		methods.Destroy(child)
	end
	self.Parent = nil
	rawset(self, "_destroyed", true)
	for tag in rawget(self, "_tags") do
		tagged[tag][self] = nil
	end
end
function methods.SetAttribute(self, name, value)
	local t = type(value)
	assert(t == "nil" or t == "number" or t == "string" or t == "boolean", "Attribut-Typ nicht erlaubt: " .. t)
	local attrs = rawget(self, "_attributes")
	if attrs[name] ~= value then
		attrs[name] = value
		local sig = rawget(self, "_attrSignals")[name]
		if sig then
			sig:Fire()
		end
	end
end
function methods.GetAttribute(self, name)
	return rawget(self, "_attributes")[name]
end
function methods.GetAttributeChangedSignal(self, name)
	local sigs = rawget(self, "_attrSignals")
	sigs[name] = sigs[name] or newSignal()
	return sigs[name]
end
function methods.GetPropertyChangedSignal(self, name)
	local sigs = rawget(self, "_propSignals")
	if not sigs then
		sigs = {}
		rawset(self, "_propSignals", sigs)
	end
	sigs[name] = sigs[name] or newSignal()
	return sigs[name]
end
function methods.PivotTo(self, target)
	if self:IsA("BasePart") then
		self.CFrame = target
	elseif self.PrimaryPart then
		self.PrimaryPart.CFrame = target
	else
		local hrp = methods.FindFirstChild(self, "HumanoidRootPart")
		assert(hrp, "PivotTo ohne PrimaryPart")
		hrp.CFrame = target
	end
end
function methods.ChangeState(_self, state)
	assert(state.EnumType == "HumanoidStateType")
end

-- Instance.new
Mock.Instance = {
	new = function(className, parent)
		local inst = newInstance(className)
		if parent then
			inst.Parent = parent
		end
		return inst
	end,
}

-- Dienste ----------------------------------------------------------------
dataModel = newInstance("DataModel")
rawget(dataModel, "_props").Name = "Game"
local services = {}
local function service(className)
	local s = newInstance(className)
	rawget(s, "_props").Name = className
	s.Parent = dataModel
	services[className] = s
	return s
end
local workspaceService = service("Workspace")
local players = service("Players")
local replicatedStorage = service("ReplicatedStorage")
local serverScriptService = service("ServerScriptService")
local runService = service("RunService")
service("TweenService")
service("CollectionService")
service("DataStoreService")
service("Lighting")
do
	-- Kamera wie auf einem Handy quer
	local camera = newInstance("Camera")
	camera.ViewportSize = Mock.Vector2.new(844, 390)
	camera.Parent = workspaceService
	workspaceService.CurrentCamera = camera
end

local bindToClose = {}
function methods.GetService(_self, name)
	local s = services[name]
	if not s then
		error("Mock kennt den Dienst " .. name .. " nicht", 2)
	end
	return s
end
function methods.BindToClose(_self, f)
	table.insert(bindToClose, f)
end
function methods.GetServerTimeNow(_self)
	return Mock.clock
end
function methods.GetPlayers(_self)
	local out = {}
	for _, child in rawget(players, "_children") do
		if child.ClassName == "Player" then
			table.insert(out, child)
		end
	end
	return out
end
function methods.GetPlayerFromCharacter(_self, character)
	for _, p in methods.GetPlayers(players) do
		if character ~= nil and p.Character == character then
			return p
		end
	end
	return nil
end

-- CollectionService
function methods.AddTag(_self, inst, tag)
	tagged[tag] = tagged[tag] or {}
	tagged[tag][inst] = true
	rawget(inst, "_tags")[tag] = true
	if isInGame(inst) and tagSignals[tag] then
		tagSignals[tag]:Fire(inst)
	end
end
function methods.GetTagged(_self, tag)
	local out = {}
	for inst in tagged[tag] or {} do
		if isInGame(inst) then
			table.insert(out, inst)
		end
	end
	return out
end
function methods.GetInstanceAddedSignal(_self, tag)
	tagSignals[tag] = tagSignals[tag] or newSignal()
	return tagSignals[tag]
end

-- TweenService: setzt die Ziele nach Ablauf der Zeit
function methods.Create(_self, inst, info, goals)
	local tween = { Completed = newSignal(), _cancelled = false }
	function tween:Play()
		task.delay(info.Time, function()
			if tween._cancelled or rawget(inst, "_destroyed") then
				return
			end
			for key, value in goals do
				inst[key] = value
			end
			tween.Completed:Fire(Mock.Enum.PlaybackState.Completed)
		end)
	end
	function tween:Cancel()
		if not tween._cancelled then
			tween._cancelled = true
			tween.Completed:Fire(Mock.Enum.PlaybackState.Cancelled)
		end
	end
	return tween
end

-- DataStore im Speicher
Mock.dataStore = {}
local function deepCopy(v)
	if type(v) ~= "table" then
		return v
	end
	local out = {}
	for k, x in v do
		out[k] = deepCopy(x)
	end
	return out
end
function methods.GetDataStore(_self, _name)
	return {
		GetAsync = function(_, key)
			return deepCopy(Mock.dataStore[key])
		end,
		SetAsync = function(_, key, value)
			Mock.dataStore[key] = deepCopy(value)
		end,
	}
end

-- RemoteEvents: der Server schickt an Spieler, wir merken uns alles.
function methods.FireClient(self, player, ...)
	Mock.clientEvents[player] = Mock.clientEvents[player] or {}
	table.insert(Mock.clientEvents[player], { name = self.Name, args = table.pack(...) })
	if player == players.LocalPlayer then
		self.OnClientEvent:Fire(...)
	end
end
function methods.FireAllClients(self, ...)
	for _, p in methods.GetPlayers(players) do
		methods.FireClient(self, p, ...)
	end
end
function methods.FireServer(self, ...)
	self.OnServerEvent:Fire(players.LocalPlayer, ...)
end

Mock.game = dataModel
Mock.workspace = workspaceService
Mock.services = services

-- Skripte laden -----------------------------------------------------------
local moduleCache = {}
local function makeEnv(scriptInst)
	local env = {
		game = dataModel,
		workspace = workspaceService,
		script = scriptInst,
		Enum = Mock.Enum,
		Instance = Mock.Instance,
		Vector3 = Mock.Vector3,
		Vector2 = Mock.Vector2,
		CFrame = Mock.CFrame,
		Color3 = Mock.Color3,
		UDim = Mock.UDim,
		UDim2 = Mock.UDim2,
		TweenInfo = Mock.TweenInfo,
		Random = Mock.Random,
		task = Mock.task,
		warn = function(...)
			print("warn:", ...)
		end,
		require = function(moduleInst)
			local path = rawget(moduleInst, "_path")
			assert(path, "require: kein ModuleScript")
			if moduleCache[moduleInst] == nil then
				local fn = loadWithEnv(path, Mock.makeEnv(moduleInst))
				moduleCache[moduleInst] = fn()
			end
			return moduleCache[moduleInst]
		end,
	}
	return setmetatable(env, { __index = _G })
end
Mock.makeEnv = makeEnv

function Mock.scriptInstance(className, name, path, parent)
	local inst = newInstance(className)
	inst.Name = name
	rawset(inst, "_path", path)
	inst.Parent = parent
	return inst
end

function Mock.runScript(inst)
	local fn = loadWithEnv(rawget(inst, "_path"), makeEnv(inst))
	task.spawn(fn)
end

-- Zeit vorspulen -------------------------------------------------------------
local DT = 1 / 30
function Mock.advance(seconds)
	local target = Mock.clock + seconds
	while Mock.clock < target - 1e-9 do
		Mock.clock += DT
		runService.Heartbeat:Fire(DT)
		runService.RenderStepped:Fire(DT)
		local due = {}
		for i = #sleeping, 1, -1 do
			if sleeping[i].wake <= Mock.clock then
				table.insert(due, 1, table.remove(sleeping, i))
			end
		end
		table.sort(due, function(a, b)
			return a.wake < b.wake
		end)
		for _, entry in due do
			resume(entry.co, table.unpack(entry.args, 1, entry.args.n))
		end
	end
end

function Mock.close()
	for _, f in bindToClose do
		task.spawn(f)
	end
end

-- Spieler -----------------------------------------------------------------
function Mock.addPlayer(name, userId)
	local player = newInstance("Player")
	player.Name = name
	player.DisplayName = name
	player.UserId = userId
	newInstance("Backpack").Parent = player
	newInstance("PlayerGui").Parent = player
	player.Parent = players
	players.PlayerAdded:Fire(player)
	return player
end

function Mock.spawnCharacter(player)
	local character = newInstance("Model")
	character.Name = player.Name
	local humanoid = newInstance("Humanoid")
	humanoid.Parent = character
	local hrp = newInstance("Part")
	hrp.Name = "HumanoidRootPart"
	hrp.Size = v3(2, 2, 1)
	hrp.CFrame = CFrame.new(0, 5, 15)
	hrp.Parent = character
	character.Parent = workspaceService
	player.Character = character
	player.CharacterAdded:Fire(character)
	return character
end

function Mock.removePlayer(player)
	players.PlayerRemoving:Fire(player)
	if player.Character then
		player.Character:Destroy()
	end
	player.Parent = nil
end

Mock.players = players
Mock.replicatedStorage = replicatedStorage
Mock.serverScriptService = serverScriptService

return Mock
