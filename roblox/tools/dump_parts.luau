-- Gibt alle Teile aller Scooter als Text aus (für tools/scooter_vorschau.py).
-- Start (vom Repo-Ordner aus):
--   roblox/tools/luaurun/target/release/luaurun run roblox/tools/dump_parts.luau > teile.txt
local Mock = requirePath("../tests/roblox_mock.luau")
local shared = Mock.Instance.new("Folder")
shared.Name = "Shared"
shared.Parent = Mock.replicatedStorage
Mock.scriptInstance("ModuleScript", "Config", "roblox/src/shared/Config.luau", shared)
local builderScript = Mock.scriptInstance("ModuleScript", "ScooterBuilder", "roblox/src/server/ScooterBuilder.luau", nil)
local env = Mock.makeEnv(nil)
local Config = env.require(shared.Config)
local Builder = env.require(builderScript)

for _, def in Config.Scooters do
	print("#" .. def.Id .. ";" .. def.Name .. ";" .. Config.Rarities[def.Rarity].Name)
	local model = Builder.build(def, nil, def.Rarity)
	for _, p in model:GetChildren() do
		if p:IsA("BasePart") and p.Name ~= "Root" then
			local c = p.CFrame
			print(string.format(
				"%s;%s;%s;%.3f,%.3f,%.3f;%.3f,%.3f,%.3f",
				table.concat({ c.p.X, c.p.Y, c.p.Z }, ","),
				table.concat(c.r, ","),
				if p.Shape then p.Shape.Name else "Block",
				p.Size.X, p.Size.Y, p.Size.Z,
				p.Color.R, p.Color.G, p.Color.B
			))
		end
	end
end
