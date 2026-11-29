-- Zahlen schön anzeigen, Schweizer Art: Fr. 12'345, 1.5 Mio., 2 Mrd.
-- Benutzt keine Roblox-Funktionen (testbar).

local Format = {}

local function group(n: number): string
	local digits = tostring(math.floor(math.abs(n)))
	local out = string.reverse(digits):gsub("(%d%d%d)", "%1'")
	out = string.reverse(out)
	if string.sub(out, 1, 1) == "'" then
		out = string.sub(out, 2)
	end
	if n < 0 then
		out = "-" .. out
	end
	return out
end

local function short(value: number, unit: string): string
	local text = string.format("%.1f", value)
	text = text:gsub("%.0$", "")
	return text .. " " .. unit
end

function Format.number(n: number): string
	local a = math.abs(n)
	if a >= 1e12 then
		return short(n / 1e12, "Bio.")
	elseif a >= 1e9 then
		return short(n / 1e9, "Mrd.")
	elseif a >= 1e6 then
		return short(n / 1e6, "Mio.")
	end
	return group(n)
end

function Format.money(n: number): string
	return "Fr. " .. Format.number(n)
end

function Format.time(seconds: number): string
	local s = math.max(0, math.ceil(seconds))
	if s < 60 then
		return s .. "s"
	end
	return string.format("%d:%02d", s // 60, s % 60)
end

return Format
