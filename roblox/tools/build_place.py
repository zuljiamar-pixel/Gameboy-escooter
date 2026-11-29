#!/usr/bin/env python3
"""Baut aus default.project.json eine fertige Roblox-Place-Datei (.rbxlx).

Die Datei kann man direkt in Roblox Studio öffnen. Man braucht dafür kein
Rojo. Es gelten die gleichen Regeln wie bei Rojo:

    Name.server.luau  -> Script
    Name.client.luau  -> LocalScript
    Name.luau         -> ModuleScript
    Ordner            -> Folder

Aufruf (im Ordner roblox/):  python3 tools/build_place.py
"""

import json
import os
import sys
from xml.sax.saxutils import escape

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUTPUT = os.path.join(ROOT, "ScooterKlau.rbxlx")

# Dienste, die immer in der Datei stehen (leer, wenn das Projekt nichts
# hineinlegt). So sieht die Datei aus wie ein normaler neuer Place.
SERVICES = [
    "Workspace",
    "Players",
    "Lighting",
    "ReplicatedStorage",
    "ServerScriptService",
    "ServerStorage",
    "StarterGui",
    "StarterPack",
    "StarterPlayer",
    "SoundService",
]


class Counter:
    def __init__(self):
        self.n = 0

    def next(self):
        self.n += 1
        return "RBX%08X" % self.n


def cdata(text):
    # "]]>" darf in CDATA nicht vorkommen; notfalls aufteilen.
    return "<![CDATA[" + text.replace("]]>", "]]]]><![CDATA[>") + "]]>"


def script_item(path, ids, indent):
    filename = os.path.basename(path)
    for suffix, cls in ((".server.luau", "Script"), (".client.luau", "LocalScript"), (".luau", "ModuleScript")):
        if filename.endswith(suffix):
            name = filename[: -len(suffix)]
            break
    else:
        return None
    with open(path, encoding="utf-8") as f:
        source = f.read()
    pad = "\t" * indent
    return (
        f'{pad}<Item class="{cls}" referent="{ids.next()}">\n'
        f"{pad}\t<Properties>\n"
        f'{pad}\t\t<string name="Name">{escape(name)}</string>\n'
        f'{pad}\t\t<ProtectedString name="Source">{cdata(source)}</ProtectedString>\n'
        f"{pad}\t</Properties>\n"
        f"{pad}</Item>\n"
    )


def folder_items(path, ids, indent):
    out = []
    for entry in sorted(os.listdir(path)):
        full = os.path.join(path, entry)
        if os.path.isdir(full):
            out.append(item("Folder", entry, folder_items(full, ids, indent + 1), ids, indent))
        else:
            text = script_item(full, ids, indent)
            if text:
                out.append(text)
    return "".join(out)


def item(cls, name, inner, ids, indent):
    pad = "\t" * indent
    return (
        f'{pad}<Item class="{cls}" referent="{ids.next()}">\n'
        f"{pad}\t<Properties>\n"
        f'{pad}\t\t<string name="Name">{escape(name)}</string>\n'
        f"{pad}\t</Properties>\n"
        f"{inner}"
        f"{pad}</Item>\n"
    )


def node(name, spec, ids, indent):
    """Ein Eintrag aus dem Rojo-Baum (ohne $properties)."""
    children = []
    if "$path" in spec:
        children.append(folder_items(os.path.join(ROOT, spec["$path"]), ids, indent + 1))
    for key, value in spec.items():
        if not key.startswith("$"):
            children.append(node(key, value, ids, indent + 1))
    cls = spec.get("$className", "Folder" if "$path" in spec else name)
    return item(cls, name, "".join(children), ids, indent)


def build():
    with open(os.path.join(ROOT, "default.project.json"), encoding="utf-8") as f:
        project = json.load(f)
    tree = project["tree"]
    ids = Counter()
    parts = []
    for service in SERVICES:
        spec = tree.get(service, {})
        if service == "StarterPlayer":
            spec = dict(spec)
            spec.setdefault("StarterPlayerScripts", {})
            spec.setdefault("StarterCharacterScripts", {})
        parts.append(node(service, spec, ids, 1))
    for key, spec in tree.items():
        if not key.startswith("$") and key not in SERVICES:
            parts.append(node(key, spec, ids, 1))
    xml = (
        '<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" '
        'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" '
        'xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">\n'
        "\t<External>null</External>\n"
        "\t<External>nil</External>\n" + "".join(parts) + "</roblox>\n"
    )
    with open(OUTPUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(xml)
    print("geschrieben:", os.path.relpath(OUTPUT, os.getcwd()))


if __name__ == "__main__":
    sys.exit(build())
