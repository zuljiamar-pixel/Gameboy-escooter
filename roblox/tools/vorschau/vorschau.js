// Zeichnet eine Szene aus tools/szenen.luau mit three.js nach.
// Die 3D-Teile, Schilder und Bildschirm-Anzeigen kommen 1:1 aus dem
// Spielcode (über das Nachbau-Roblox). Nur Licht, Figuren und die
// Roblox-eigenen Knöpfe (Joystick, Springen, Rucksack, Prompt) sind
// hier nachgezeichnet.

import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const params = new URLSearchParams(location.search);
const data = await (await fetch(`szenen/${params.get("szene")}.json`)).json();
const W = window.innerWidth;
const H = window.innerHeight;
const TOP_INSET = 58; // Roblox-Leiste oben (GuiInset)

// Schriften laden. Emoji werden als Bildchen (Twemoji) gezeichnet, weil der
// Browser ohne Bildschirm keine farbigen Emoji-Schriften kann.
await document.fonts.load('20px "Fredoka One"', "Fr. 0123456789");
await document.fonts.ready;
const EMOJI_RE = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu;
function emojiSrc(seq) {
	let cps = [...seq].map((c) => c.codePointAt(0));
	if (!cps.includes(0x200d)) cps = cps.filter((c) => c !== 0xfe0f);
	return `node_modules/@twemoji/svg/${cps.map((c) => c.toString(16)).join("-")}.svg`;
}
function escapeHtml(s) {
	return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
function richHtml(text) {
	let out = "";
	let last = 0;
	for (const m of text.matchAll(EMOJI_RE)) {
		out += escapeHtml(text.slice(last, m.index));
		out += `<img class="e" src="${emojiSrc(m[0])}">`;
		last = m.index + m[0].length;
	}
	return out + escapeHtml(text.slice(last));
}
const emojiImages = new Map();
async function emojiImage(seq) {
	if (!emojiImages.has(seq)) {
		const img = new Image();
		img.src = emojiSrc(seq);
		await img.decode().catch(() => {});
		emojiImages.set(seq, img);
	}
	return emojiImages.get(seq);
}

// Renderer, Licht, Himmel ----------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById("wrap").prepend(renderer.domElement);

const scene = new THREE.Scene();
{
	const c = document.createElement("canvas");
	c.width = 2;
	c.height = 256;
	const g = c.getContext("2d");
	const grad = g.createLinearGradient(0, 0, 0, 256);
	grad.addColorStop(0, "#3f86d8");
	grad.addColorStop(0.6, "#8fc0ec");
	grad.addColorStop(1, "#dbeaf5");
	g.fillStyle = grad;
	g.fillRect(0, 0, 2, 256);
	const tex = new THREE.CanvasTexture(c);
	tex.colorSpace = THREE.SRGBColorSpace;
	scene.background = tex;
}
scene.fog = new THREE.Fog(0xc9dff0, 260, 760);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;
scene.add(new THREE.HemisphereLight(0xe2ecff, 0x6b8a4e, 1.1));

const cam = new THREE.PerspectiveCamera(data.camera.fov, W / H, 0.3, 2000);
cam.position.fromArray(data.camera.pos);
cam.lookAt(new THREE.Vector3().fromArray(data.camera.target));

const target = new THREE.Vector3().fromArray(data.camera.target);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
sun.position.copy(target).add(new THREE.Vector3(-90, 110, -80));
sun.target.position.copy(target);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
const sc = sun.shadow.camera;
sc.left = sc.bottom = -150;
sc.right = sc.top = 150;
sc.near = 1;
sc.far = 450;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// weite Wiese bis zum Horizont
{
	const m = new THREE.Mesh(
		new THREE.PlaneGeometry(4000, 4000),
		new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.3, 0.55, 0.26, THREE.SRGBColorSpace), roughness: 1 }),
	);
	m.rotation.x = -Math.PI / 2;
	m.position.y = -0.05;
	m.receiveShadow = true;
	scene.add(m);
}

// Teile ------------------------------------------------------------------------
function cfMatrix(cf) {
	const r = cf.r;
	const p = cf.p;
	return new THREE.Matrix4().set(r[0], r[1], r[2], p[0], r[3], r[4], r[5], p[1], r[6], r[7], r[8], p[2], 0, 0, 0, 1);
}

const matCache = new Map();
function material(p) {
	const key = [p.c.join(","), p.m, p.t, p.refl].join("|");
	if (matCache.has(key)) return matCache.get(key);
	const color = new THREE.Color().setRGB(p.c[0], p.c[1], p.c[2], THREE.SRGBColorSpace);
	const transparent = p.t > 0;
	let m;
	switch (p.m) {
		case "Neon":
			m = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.5), transparent, opacity: 1 - p.t });
			break;
		case "Glass":
			m = new THREE.MeshStandardMaterial({ color, roughness: 0.05, metalness: 0.3, transparent: true, opacity: Math.min(0.75, 1 - p.t) });
			break;
		case "Foil":
			m = new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.85 });
			break;
		case "Metal":
		case "CorrodedMetal":
			m = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.45 });
			break;
		case "Grass":
		case "Asphalt":
		case "Concrete":
		case "Brick":
		case "Wood":
			m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, transparent, opacity: 1 - p.t });
			break;
		default:
			m = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.0, transparent, opacity: 1 - p.t });
	}
	matCache.set(key, m);
	return m;
}

function geometry(p) {
	const [sx, sy, sz] = p.s;
	if (p.sh === "Cylinder") {
		const r = Math.min(sy, sz) / 2;
		const g = new THREE.CylinderGeometry(r, r, sx, 28);
		g.rotateZ(Math.PI / 2);
		return g;
	}
	if (p.sh === "Ball") return new THREE.SphereGeometry(Math.min(sx, sy, sz) / 2, 24, 16);
	return new THREE.BoxGeometry(sx, sy, sz);
}

const solid = []; // für Verdeckung der Schilder
for (const p of data.parts) {
	const mesh = new THREE.Mesh(geometry(p), material(p));
	mesh.matrixAutoUpdate = false;
	mesh.matrix.copy(cfMatrix(p.cf));
	const big = p.s[0] * p.s[2] > 2000;
	mesh.castShadow = p.m !== "Neon" && !big && p.t < 0.5;
	mesh.receiveShadow = true;
	scene.add(mesh);
	if (p.t < 0.5) solid.push(mesh);
}

// Schilder über den Garagen (SurfaceGui)
async function textCanvas(text, w, h) {
	const c = document.createElement("canvas");
	c.width = w;
	c.height = h;
	const g = c.getContext("2d");
	const parts = [];
	let last = 0;
	for (const m of text.matchAll(EMOJI_RE)) {
		parts.push({ text: text.slice(last, m.index) }, { emoji: await emojiImage(m[0]) });
		last = m.index + m[0].length;
	}
	parts.push({ text: text.slice(last) });
	let size = h * 0.8;
	const font = (s) => `${s}px "Fredoka One"`;
	const width = () => parts.reduce((sum, p) => sum + (p.emoji ? size * 1.1 : g.measureText(p.text).width), 0);
	g.font = font(size);
	while (width() > w * 0.95 && size > 8) {
		size -= 2;
		g.font = font(size);
	}
	let x = (w - width()) / 2;
	const y = h / 2 + size * 0.05;
	g.textBaseline = "middle";
	g.lineWidth = Math.max(2, size * 0.12);
	g.strokeStyle = "#000";
	g.lineJoin = "round";
	g.fillStyle = "#fff";
	for (const p of parts) {
		if (p.emoji) {
			if (p.emoji.complete && p.emoji.naturalWidth > 0) g.drawImage(p.emoji, x + size * 0.05, y - size * 0.5, size, size);
			x += size * 1.1;
		} else {
			g.strokeText(p.text, x, y);
			g.fillText(p.text, x, y);
			x += g.measureText(p.text).width;
		}
	}
	return c;
}
for (const s of data.signs) {
	const pps = 40;
	const tex = new THREE.CanvasTexture(await textCanvas(s.text, Math.round(s.s[0] * pps), Math.round(s.s[1] * pps)));
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = 8;
	const plane = new THREE.Mesh(new THREE.PlaneGeometry(s.s[0], s.s[1]), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
	const local = new THREE.Matrix4();
	if (s.face === "Front") {
		local.makeRotationY(Math.PI).setPosition(0, 0, -s.s[2] / 2 - 0.02);
	} else {
		local.makeTranslation(0, 0, s.s[2] / 2 + 0.02);
	}
	plane.matrixAutoUpdate = false;
	plane.matrix.copy(cfMatrix(s.cf).multiply(local));
	scene.add(plane);
}

// Figuren (einfache Klötzchen-Avatare) ----------------------------------------
const OUTFITS = {
	Anna: { shirt: "#ff5fa8", pants: "#2f3170", hair: "#7a3e12" },
	Ben: { shirt: "#2f7cf6", pants: "#1d2533", hair: "#1c1c1c" },
	Clara: { shirt: "#20c060", pants: "#6b4a2a", hair: "#e0b040" },
	Dario: { shirt: "#f59e0b", pants: "#334155", hair: "#3a2412" },
};
const SKIN = "#ffcf9e";
function box(group, size, pos, color, rot) {
	const m = new THREE.Mesh(
		new THREE.BoxGeometry(...size),
		new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.6 }),
	);
	m.position.set(...pos);
	if (rot) m.rotation.set(...rot);
	m.castShadow = true;
	m.receiveShadow = true;
	group.add(m);
	return m;
}
const nameTags = [];
for (const c of data.characters) {
	const o = OUTFITS[c.name] || OUTFITS.Ben;
	const g = new THREE.Group();
	g.matrixAutoUpdate = false;
	g.matrix.copy(cfMatrix(c.cf));
	// HRP-Mitte = Bauchmitte; Beine 2 hoch darunter
	box(g, [0.95, 2, 1], [-0.5, -2, 0], o.pants);
	box(g, [0.95, 2, 1], [0.5, -2, 0], o.pants);
	box(g, [2, 2, 1], [0, 0, 0], o.shirt);
	box(g, [1, 2, 1], [-1.5, 0, 0], SKIN);
	if (c.glove) {
		box(g, [1, 1, 2.1], [1.5, 0.55, -0.9], SKIN);
		const glove = new THREE.Mesh(
			new THREE.SphereGeometry(0.78, 20, 14),
			new THREE.MeshStandardMaterial({ color: "#dc1e1e", roughness: 0.4 }),
		);
		glove.position.set(1.5, 0.55, -2.15);
		glove.castShadow = true;
		g.add(glove);
	} else {
		box(g, [1, 2, 1], [1.5, 0, 0], SKIN);
	}
	box(g, [1.25, 1.25, 1.25], [0, 1.65, 0], SKIN);
	box(g, [1.32, 0.35, 1.32], [0, 2.38, 0.02], o.hair);
	box(g, [0.18, 0.28, 0.05], [-0.28, 1.75, -0.64], "#1a1a1a");
	box(g, [0.18, 0.28, 0.05], [0.28, 1.75, -0.64], "#1a1a1a");
	box(g, [0.5, 0.08, 0.05], [0, 1.38, -0.64], "#7a2a2a");
	scene.add(g);
	const head = new THREE.Vector3(0, 3.3, 0).applyMatrix4(cfMatrix(c.cf));
	nameTags.push({ pos: head, text: c.name });
}

// Bildschirm-Anzeigen (GuiObjects aus dem Client-Skript) -------------------------
function css(c, alpha = 1) {
	return `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${alpha})`;
}
const FONTS = {
	FredokaOne: '"Fredoka One", sans-serif',
	GothamMedium: '"DejaVu Sans", sans-serif',
	GothamBold: '"DejaVu Sans", sans-serif',
	SourceSans: '"DejaVu Sans", sans-serif',
};
const measurer = document.createElement("div");
measurer.style.cssText = "position:absolute;visibility:hidden;line-height:1.05;white-space:pre-wrap;overflow-wrap:break-word;";
document.body.appendChild(measurer);
function fitText(text, font, w, h) {
	measurer.style.fontFamily = font;
	measurer.style.width = `${w}px`;
	measurer.innerHTML = richHtml(text);
	let lo = 1;
	let hi = 100;
	while (hi - lo > 0.5) {
		const mid = (lo + hi) / 2;
		measurer.style.fontSize = `${mid}px`;
		if (measurer.scrollHeight <= h && measurer.scrollWidth <= w + 0.5) lo = mid;
		else hi = mid;
	}
	return lo;
}
function textShadow(color, px) {
	const s = [];
	for (let a = 0; a < 16; a++) {
		const x = (Math.cos((a / 16) * Math.PI * 2) * px).toFixed(2);
		const y = (Math.sin((a / 16) * Math.PI * 2) * px).toFixed(2);
		s.push(`${x}px ${y}px 0 ${color}`);
	}
	return s.join(",");
}

function renderGui(node, parentEl, pw, ph, placed) {
	if (!node.visible) return;
	let w = node.size[0] * pw + node.size[1];
	let h = node.size[2] * ph + node.size[3];
	if (node.maxSize) {
		w = Math.min(w, node.maxSize[0]);
		h = Math.min(h, node.maxSize[1]);
	}
	let x;
	let y;
	if (placed) {
		[x, y] = placed(w, h);
	} else {
		x = node.pos[0] * pw + node.pos[1] - node.anchor[0] * w;
		y = node.pos[2] * ph + node.pos[3] - node.anchor[1] * h;
	}
	const el = document.createElement("div");
	el.className = "g";
	el.style.left = `${x}px`;
	el.style.top = `${y}px`;
	el.style.width = `${w}px`;
	el.style.height = `${h}px`;
	if (node.bgT < 1) el.style.background = css(node.bg, 1 - node.bgT);
	if (node.corner) el.style.borderRadius = `${node.corner}px`;
	const isText = node.cls === "TextLabel" || node.cls === "TextButton";
	if (node.stroke && !isText) el.style.boxShadow = `0 0 0 ${node.stroke.thickness}px ${css(node.stroke.color)}`;
	parentEl.appendChild(el);

	const pad = node.padding || [0, 0, 0, 0];
	const iw = w - pad[0] - pad[1];
	const ih = h - pad[2] - pad[3];
	if (isText && node.text) {
		const t = document.createElement("div");
		t.className = "t";
		t.style.left = `${pad[0]}px`;
		t.style.top = `${pad[2]}px`;
		t.style.right = `${pad[1]}px`;
		t.style.bottom = `${pad[3]}px`;
		t.style.inset = `${pad[2]}px ${pad[1]}px ${pad[3]}px ${pad[0]}px`;
		const font = FONTS[node.font] || FONTS.SourceSans;
		t.style.fontFamily = font;
		t.style.fontSize = `${fitText(node.text, font, iw, ih)}px`;
		t.style.color = css(node.textColor, 1 - node.textT);
		const ax = { Left: "flex-start", Center: "center", Right: "flex-end" }[node.xAlign];
		const ay = { Top: "flex-start", Center: "center", Bottom: "flex-end" }[node.yAlign];
		t.style.justifyContent = ax;
		t.style.alignItems = ay;
		t.style.textAlign = node.xAlign.toLowerCase();
		const shadows = [];
		if (node.stroke) shadows.push(textShadow(css(node.stroke.color), node.stroke.thickness));
		else if (node.strokeT < 1) shadows.push(textShadow(`rgba(0,0,0,${1 - node.strokeT})`, 1.2));
		if (shadows.length) t.style.textShadow = shadows.join(",");
		t.innerHTML = `<span>${richHtml(node.text)}</span>`;
		el.appendChild(t);
	}
	const inner = document.createElement("div");
	inner.className = "g";
	inner.style.left = `${pad[0]}px`;
	inner.style.top = `${pad[2]}px`;
	inner.style.width = `${iw}px`;
	inner.style.height = `${ih}px`;
	el.appendChild(inner);
	const kids = [...node.children];
	if (node.list) {
		kids.sort((a, b) => a.order - b.order);
		let cy = 0;
		for (const k of kids) {
			if (!k.visible) continue;
			renderGui(k, inner, iw, ih, (cw, ch) => {
				const cx = node.list.halign === "Right" ? iw - cw : node.list.halign === "Center" ? (iw - cw) / 2 : 0;
				const pos = [cx, cy];
				cy += ch + node.list.padding;
				return pos;
			});
		}
	} else {
		for (const k of kids) renderGui(k, inner, iw, ih);
	}
}

// Schilder über Scootern, Kassen usw. (BillboardGui)
const labels = document.getElementById("labels");
const raycaster = new THREE.Raycaster();
cam.updateMatrixWorld();
const camForward = new THREE.Vector3();
cam.getWorldDirection(camForward);
const pxPerStud = (pos) => H / (2 * pos.clone().sub(cam.position).dot(camForward) * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
function project(pos) {
	const v = pos.clone().project(cam);
	return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, inFront: v.z < 1 };
}
function occluded(pos) {
	const dir = pos.clone().sub(cam.position);
	const dist = dir.length();
	raycaster.set(cam.position, dir.normalize());
	raycaster.far = dist - 0.6;
	return raycaster.intersectObjects(solid, false).length > 0;
}
const bills = data.billboards
	.map((b) => ({ ...b, v: new THREE.Vector3().fromArray(b.pos) }))
	.map((b) => ({ ...b, d: b.v.distanceTo(cam.position) }))
	.sort((a, b) => b.d - a.d);
for (const b of bills) {
	const anyText = (n) => n.visible && ((n.text && n.text.length > 0) || n.children.some(anyText));
	if (!b.children.some(anyText) || b.d > b.maxDist) continue;
	const s = project(b.v);
	if (!s.inFront || s.x < -200 || s.x > W + 200 || s.y < -100 || s.y > H + 100) continue;
	if (!b.top && occluded(b.v)) continue;
	const ppst = pxPerStud(b.v);
	const bw = b.size[0] * ppst + b.size[1];
	const bh = b.size[2] * ppst + b.size[3];
	const host = document.createElement("div");
	host.className = "g";
	host.style.left = `${s.x - bw / 2}px`;
	host.style.top = `${s.y - bh / 2}px`;
	host.style.width = `${bw}px`;
	host.style.height = `${bh}px`;
	labels.appendChild(host);
	for (const child of b.children) renderGui(child, host, bw, bh);
}
for (const tag of nameTags) {
	const s = project(tag.pos);
	if (!s.inFront || occluded(tag.pos)) continue;
	const el = document.createElement("div");
	el.className = "g";
	el.style.cssText += `left:${s.x - 60}px;top:${s.y - 10}px;width:120px;height:20px;text-align:center;font:15px "DejaVu Sans",sans-serif;color:#fff;text-shadow:${textShadow("rgba(0,0,0,0.8)", 1)}`;
	el.textContent = tag.text;
	labels.appendChild(el);
}

// Roblox-eigene Anzeigen -----------------------------------------------------------
const ui = document.getElementById("ui");
function addEl(html, style) {
	const el = document.createElement("div");
	el.className = "g";
	el.style.cssText += style;
	el.innerHTML = html;
	ui.appendChild(el);
	return el;
}
if (data.ui) {
	// Leiste oben links (Menü, Chat) und Hinweis oben rechts
	addEl("", "left:14px;top:12px;width:40px;height:40px;border-radius:20px;background:rgba(20,20,25,0.6)");
	addEl("", "left:24px;top:22px;width:20px;height:3px;background:#fff;box-shadow:0 7px 0 #fff,0 14px 0 #fff");
	addEl("", "left:62px;top:12px;width:40px;height:40px;border-radius:20px;background:rgba(20,20,25,0.6)");
	addEl("", "left:72px;top:23px;width:20px;height:15px;border-radius:4px;border:2.5px solid #fff;box-sizing:border-box");
	// Joystick und Springen (Handy)
	addEl("", `left:28px;top:${H - 148}px;width:120px;height:120px;border-radius:60px;background:rgba(255,255,255,0.12);box-shadow:0 0 0 2px rgba(255,255,255,0.35)`);
	addEl("", `left:63px;top:${H - 113}px;width:50px;height:50px;border-radius:25px;background:rgba(255,255,255,0.35)`);
	addEl(
		'<div style="position:absolute;left:24px;top:22px;border:14px solid transparent;border-bottom:18px solid rgba(255,255,255,0.85);border-top:0"></div>',
		`left:${W - 118}px;top:${H - 128}px;width:76px;height:76px;border-radius:38px;background:rgba(255,255,255,0.12);box-shadow:0 0 0 2px rgba(255,255,255,0.35)`,
	);
	// Rucksack mit dem Schubser
	if (data.tool) {
		const ring = data.tool.equipped ? "box-shadow:0 0 0 2px #fff" : "";
		addEl(
			`<div style="position:absolute;left:5px;top:2px;font:12px 'DejaVu Sans';color:#fff">1</div>
			 <div style="position:absolute;left:20px;top:9px;width:22px;height:22px;border-radius:11px;background:#dc1e1e"></div>
			 <div style="position:absolute;left:0;right:0;bottom:3px;text-align:center;font:10px 'DejaVu Sans';color:#fff">${data.tool.name}</div>`,
			`left:${W / 2 - 30}px;top:${H - 66}px;width:60px;height:56px;border-radius:8px;background:rgba(25,25,30,0.6);${ring}`,
		);
	}
	// Prompt (E-Taste bzw. Tippen auf dem Handy)
	if (data.prompt) {
		const s = project(new THREE.Vector3().fromArray(data.prompt.pos));
		addEl(
			`<div style="position:absolute;left:8px;top:12px;width:40px;height:40px;border-radius:20px;background:#fff;box-shadow:0 0 0 3px rgba(255,255,255,0.4)"></div>
			 <div style="position:absolute;left:58px;top:9px;font:13px 'DejaVu Sans';color:#ddd;white-space:nowrap">${data.prompt.object}</div>
			 <div style="position:absolute;left:58px;top:27px;font:bold 19px 'DejaVu Sans',sans-serif;color:#fff;white-space:nowrap">${data.prompt.action}</div>`,
			`left:${s.x - 20}px;top:${s.y - 32}px;height:64px;padding-right:16px;min-width:180px;border-radius:12px;background:rgba(20,20,25,0.65)`,
		).style.width = "auto";
	}
	addEl("Vorschau – nachbaut us em Spielcode", `left:${W - 260}px;top:6px;width:250px;height:14px;text-align:right;font:10px 'DejaVu Sans';color:rgba(255,255,255,0.75);text-shadow:0 0 2px #000`);

	// Die Anzeigen aus dem Client-Skript (unterhalb der Roblox-Leiste)
	const area = document.createElement("div");
	area.className = "g";
	area.style.left = "0px";
	area.style.top = `${TOP_INSET}px`;
	area.style.width = `${W}px`;
	area.style.height = `${H - TOP_INSET}px`;
	ui.appendChild(area);
	for (const root of data.ui) renderGui(root, area, W, H - TOP_INSET);
}

renderer.render(scene, cam);
await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
window.fertig = true;
