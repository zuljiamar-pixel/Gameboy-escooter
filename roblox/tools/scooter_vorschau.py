#!/usr/bin/env python3
"""Zeichnet alle Scooter aus den Teilen von dump_parts.luau (braucht matplotlib).

Vom Repo-Ordner aus:
    roblox/tools/luaurun/target/release/luaurun run roblox/tools/dump_parts.luau > teile.txt
    python3 roblox/tools/scooter_vorschau.py teile.txt roblox/docs/scooter.png
"""
import math
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from mpl_toolkits.mplot3d.art3d import Poly3DCollection  # noqa: E402


def read(path):
    scooters = []
    for line in open(path, encoding="utf-8"):
        line = line.strip()
        if line.startswith("#"):
            _, name, rarity = line[1:].split(";")
            scooters.append({"name": name, "rarity": rarity, "parts": []})
        elif line:
            p, r, shape, size, col = line.split(";")
            scooters[-1]["parts"].append((
                [float(v) for v in p.split(",")],
                [float(v) for v in r.split(",")],
                shape,
                [float(v) for v in size.split(",")],
                [float(v) for v in col.split(",")],
            ))
    return scooters


def faces(shape, s):
    hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2
    if shape == "Cylinder":  # Achse entlang X
        ring = [(math.cos(i * math.pi / 8) * hy, math.sin(i * math.pi / 8) * hz) for i in range(16)]
        out = [[(-hx, y, z) for y, z in ring], [(hx, y, z) for y, z in ring]]
        for i in range(16):
            (y1, z1), (y2, z2) = ring[i], ring[(i + 1) % 16]
            out.append([(-hx, y1, z1), (hx, y1, z1), (hx, y2, z2), (-hx, y2, z2)])
        return out
    c = [(x, y, z) for x in (-hx, hx) for y in (-hy, hy) for z in (-hz, hz)]
    return [[c[i] for i in f] for f in ((0, 1, 3, 2), (4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5))]


def world(p, r, v):
    x = r[0] * v[0] + r[1] * v[1] + r[2] * v[2] + p[0]
    y = r[3] * v[0] + r[4] * v[1] + r[5] * v[2] + p[1]
    z = r[6] * v[0] + r[7] * v[1] + r[8] * v[2] + p[2]
    return (z, x, y)  # Roblox: Y ist oben, -Z ist vorne


def main(src, dst):
    scooters = read(src)
    fig = plt.figure(figsize=(12, 9), dpi=100, facecolor="white")
    for i, sc in enumerate(scooters):
        ax = fig.add_subplot(3, 4, i + 1, projection="3d")
        for p, r, shape, size, col in sc["parts"]:
            polys = [[world(p, r, v) for v in f] for f in faces(shape, size)]
            ax.add_collection3d(Poly3DCollection(polys, facecolors=[col], edgecolors=(0, 0, 0, 0.2), linewidths=0.3))
        ax.set_xlim(-3.5, 4.5)
        ax.set_ylim(-4, 4)
        ax.set_zlim(0, 8)
        ax.set_box_aspect((8, 8, 8))
        ax.view_init(elev=18, azim=-55)
        ax.set_axis_off()
        ax.set_title(f"{sc['name']}\n{sc['rarity']}", fontsize=12, y=0.92)
    plt.subplots_adjust(left=0, right=1, top=0.97, bottom=0, wspace=0, hspace=0)
    plt.savefig(dst)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
