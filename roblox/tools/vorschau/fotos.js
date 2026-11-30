// Macht aus den Szenen von tools/szenen.luau PNG-Bilder (Handy quer, 2x).
//
// Vom Repo-Ordner aus:
//   (cd roblox/tools/vorschau && npm install)
//   roblox/tools/luaurun/target/release/luaurun run roblox/tools/szenen.luau > szenen.txt
//   node roblox/tools/vorschau/fotos.js szenen.txt roblox/docs
//
// Braucht Playwright mit Chromium.

const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const [, , szenenFile, outDir] = process.argv;
const scenes = {};
for (const line of fs.readFileSync(szenenFile, "utf8").split("\n")) {
	if (line.startsWith("SZENE ")) {
		const json = line.slice(6);
		scenes[JSON.parse(json).name] = json;
	}
}

const root = __dirname;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".woff": "font/woff", ".svg": "image/svg+xml" };
const server = http.createServer((req, res) => {
	const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
	const m = url.match(/^\/szenen\/(.+)\.json$/);
	if (m && scenes[m[1]]) {
		res.writeHead(200, { "content-type": "application/json" });
		return res.end(scenes[m[1]]);
	}
	const file = path.join(root, path.normalize(url === "/" ? "/index.html" : url));
	if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
		res.writeHead(404);
		return res.end();
	}
	res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
	fs.createReadStream(file).pipe(res);
});

(async () => {
	await new Promise((r) => server.listen(0, "127.0.0.1", r));
	const port = server.address().port;
	const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
	// Handy quer (ungefähr ein iPhone/Android-Handy), doppelte Pixel
	const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
	page.on("console", (msg) => {
		if (msg.type() === "error") console.log("Browser:", msg.text());
	});
	page.on("pageerror", (err) => console.log("Seitenfehler:", err.message));
	fs.mkdirSync(outDir, { recursive: true });
	for (const name of Object.keys(scenes)) {
		await page.goto(`http://127.0.0.1:${port}/index.html?szene=${encodeURIComponent(name)}`);
		await page.waitForFunction("window.fertig === true", null, { timeout: 180000 });
		const file = path.join(outDir, `${name}.png`);
		await page.screenshot({ path: file });
		console.log("Bild:", file);
	}
	await browser.close();
	server.close();
})();
