# Scooter-Klau 🛴 (Roblox)

Ein eigenes Roblox-Spiel im Stil der „Klau-dir-was“-Spiele, die auf Roblox
gerade viral sind (wie *Steal an Egg*), aber mit **E-Scootern** und ein paar
eigenen Ideen. Alle Texte im Spiel sind auf Schweizerdeutsch.

| Garage mit Geld | Auf der Strasse kaufen |
|---|---|
| ![Garage](docs/2_garage.png) | ![Kaufen](docs/3_kaufe.png) |
| **Klauen: Ben fährt davon, Anna jagt ihn** | **Abgeschlossene Garage** |
| ![Klauen](docs/4_klaue.png) | ![Abgeschlossen](docs/5_abgschlosse.png) |
| **Stosszyt** | **Hilfe beim Start** |
| ![Stosszyt](docs/6_stosszyt.png) | ![Hilfe](docs/1_hilfe.png) |

![Übersicht](docs/7_uebersicht.png)

![Alle Scooter](docs/scooter.png)

*Diese Bilder sind **keine Screenshots aus Roblox**. Sie sind nachgebaut:
Der echte Spielcode läuft im Nachbau-Roblox (`tests/roblox_mock.luau`), und
`tools/vorschau/` zeichnet daraus die Teile, Schilder und Bildschirm-Anzeigen
so, wie sie auf einem Handy (quer) aussehen würden. Figuren, Licht und die
Roblox-Knöpfe (Joystick, Springen, Rucksack) sind nur ungefähr.*

## So geht das Spiel

1. Auf der Strasse fahren Scooter vorbei. Geh hin und drück **E**, um einen zu
   **kaufen**. Er fährt dann von selbst in deine Garage.
2. Jeder Scooter in deiner Garage **verdient Geld**. Das Geld sammelt sich bei
   der **gelben Kasse** vor dem Parkplatz. Lauf darüber, um es einzusammeln.
3. **Klau** Scooter aus anderen Garagen (E gedrückt halten). Dann **fährst du
   darauf** und musst zurück in deine eigene Garage, bevor der **Akku leer**
   ist. Je seltener der Scooter, desto kürzer hält der Akku.
4. Mit dem **Schubser** (roter Boxhandschuh, Taste **1** und dann klicken)
   stösst du Diebe vom Scooter. Der Scooter fährt dann zurück nach Hause.
5. Stell dich auf den **grünen Knopf** in deiner Garage: Dann ist sie
   **45 Sekunden abgeschlossen** (rotes Lasertor). Danach muss das Schloss
   30 Sekunden laden.
6. Alle 4 Minuten ist **Stosszyt**: Die Laternen werden rot, und es kommen
   mehr und seltenere Scooter.
7. **Rebirth**: Wenn du genug Geld hast, fängst du von vorne an, verdienst
   danach aber dauerhaft mehr (+50 % pro Rebirth).

### Eigene Ideen

* Man klaut **E-Scooter** statt Eier oder Figuren.
* Beim Klauen **fährt man auf dem Scooter** (schneller als laufen) …
* … aber der **Akku** läuft ab, und seltene Scooter halten kürzer.
* **Stosszyt**: rote Laternen, mehr und seltenere Scooter.
* **Mutationen** Gold, Diamant und Regeboge.
* Alles auf **Schweizerdeutsch**, mit Franken, Bergkönig und Schweizer Fahne.

### Die Scooter

| Scooter | Seltenheit | Preis | Geld pro Sekunde |
|---|---|---:|---:|
| Rostlaube | Gwöhnlich | Fr. 25 | 1 |
| Pendler | Gwöhnlich | Fr. 75 | 3 |
| Stadtflitzer | Ungwöhnlich | Fr. 300 | 10 |
| Pizza-Kurier | Ungwöhnlich | Fr. 650 | 20 |
| Offroad-Bock | Rar | Fr. 2'500 | 65 |
| Neon-Glider | Rar | Fr. 5'000 | 120 |
| Turbo-Trotti | Episch | Fr. 18'000 | 380 |
| Bergkönig | Episch | Fr. 40'000 | 750 |
| Blitz 3000 | Legendär | Fr. 150'000 | 2'200 |
| Goldflitzer | Legendär | Fr. 350'000 | 4'800 |
| Raketen-Roller | Mythisch | Fr. 1.2 Mio. | 14'000 |
| Wheelie-König | Geheim | Fr. 6 Mio. | 55'000 |

**Mutationen** machen einen Scooter teurer und wertvoller:
Gold ×2 (4 %), Diamant ×5 (1,2 %), Regeboge ×10 (0,3 %).
Alle Zahlen stehen in [`src/shared/Config.luau`](src/shared/Config.luau) und
können dort geändert werden.

## Spielen in Roblox Studio

Du brauchst einen **Computer** (Windows oder Mac). Roblox Studio gibt es
nicht für Handy oder Tablet.

1. Installiere **Roblox Studio**: <https://create.roblox.com/> → *Start Creating*.
2. Lade die Datei [`ScooterKlau.rbxlx`](ScooterKlau.rbxlx) herunter
   (auf GitHub: Datei öffnen → Knopf *Download raw file*).
3. In Roblox Studio: **File → Open from File…** und die Datei auswählen.
4. Oben auf **Play** (▶) drücken. Fertig!

**Mit mehreren Spielern testen:** Im Reiter **Test** bei *Clients and Servers*
„2 Players“ wählen und **Start** drücken. Dann gehen zwei Fenster auf, und du
kannst dir selbst Scooter klauen.

## Veröffentlichen, damit Freunde mitspielen können

1. In Studio: **File → Publish to Roblox** und einen Namen eingeben.
2. **Home → Game Settings**:
   * *Security*: **Enable Studio Access to API Services** einschalten.
     Sonst wird der Spielstand nicht gespeichert.
   * *Places* → das Spiel → **Max Players: 8** (es gibt 8 Garagen).
   * *Permissions*: auf **Public** stellen, wenn alle es finden sollen.

Ohne Veröffentlichung funktioniert alles, nur das Speichern nicht (in Studio
steht dann eine gelbe Warnung im Output, das ist normal).

## Für Entwickler

```
roblox/
├── default.project.json       Rojo-Projekt (welche Datei wohin kommt)
├── ScooterKlau.rbxlx          fertige Place-Datei (aus src/ gebaut)
├── src/
│   ├── shared/                → ReplicatedStorage.Shared
│   │   ├── Config.luau          alle Zahlen, Scooter, Zufall
│   │   └── Format.luau          Fr. 1'234, 1.5 Mio.
│   ├── server/                → ServerScriptService.Server
│   │   ├── Main.server.luau     Spiellogik (kaufen, klauen, Geld …)
│   │   ├── MapBuilder.luau      baut Strasse und Garagen per Code
│   │   ├── ScooterBuilder.luau  baut die Scooter aus Teilen
│   │   └── PlayerData.luau      speichern (DataStore)
│   └── client/                → StarterPlayer.StarterPlayerScripts.Client
│       └── Client.client.luau   Anzeige, Meldungen, Akku-Balken, Hilfe
├── tests/
│   ├── run_tests.luau         Unit-Tests für Config und Format
│   ├── roblox_mock.luau       kleines Nachbau-Roblox
│   └── simulate.luau          spielt das ganze Spiel automatisch durch
└── tools/
    ├── test.sh                alle Prüfungen + .rbxlx neu bauen
    ├── build_place.py         baut ScooterKlau.rbxlx ohne Rojo
    ├── luaurun/               kleiner Luau-Runner (Rust) für die Tests
    ├── dump_parts.luau        Scooter-Teile ausgeben …
    ├── scooter_vorschau.py    … und als Bild zeichnen
    ├── szenen.luau            Spielszenen im Nachbau-Roblox nachstellen …
    └── vorschau/              … und mit three.js als Handy-Bilder zeichnen
```

Die Map und die Scooter werden beim Start komplett per Code gebaut. Man
braucht also keine Modelle oder Meshes, und alles steht in `src/`.

**Vorschau-Bilder neu machen** (braucht Node.js und Playwright):

```sh
(cd roblox/tools/vorschau && npm install)
roblox/tools/luaurun/target/release/luaurun run roblox/tools/szenen.luau > szenen.txt
node roblox/tools/vorschau/fotos.js szenen.txt roblox/docs
```

**Mit Rojo** (live aus VS Code nach Studio): `rojo serve` im Ordner `roblox/`
und in Studio das Rojo-Plugin verbinden.

**Ohne Studio prüfen** (braucht Rust und Python):

```sh
sh roblox/tools/test.sh
```

Das kompiliert alle Luau-Dateien, führt die Unit-Tests aus, spielt im
Nachbau-Roblox einmal alles durch (beitreten, kaufen, Geld einsammeln, klauen,
schubsen, Akku leer, abschliessen, verkaufen, Rebirth, Stosszyt, speichern und
laden), prüft mit [selene](https://github.com/Kampfkarren/selene) (falls
installiert) und baut danach `ScooterKlau.rbxlx` neu. Der Nachbau meldet
Fehler bei unbekannten Eigenschaften und Enum-Werten, genau wie Roblox.
Physik und Grafik kann er aber nicht prüfen; dafür braucht es Studio.
