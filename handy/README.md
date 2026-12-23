# E-Scooter Wheelie – Handy-Version 📱

Das gleiche Spiel wie auf dem PyBadge, aber für **Android-Handys** (und jeden
Browser). Die Physik ist 1:1 aus [`code.py`](../code.py) übernommen (gleicher
Wheelie, gleicher Burnout und Boost). Nur Tempo und Anzug hat jeder Scooter
seine eigenen. Neu dazu kommt der **Stoppie**.

| Menü | Custom | Tuning |
|---|---|---|
| ![Menü](store/screenshot-1-menue.jpg) | ![Custom](store/screenshot-5-custom.jpg) | ![Tuning](store/screenshot-2-tuning.jpg) |

| Stoppie | Wheelie | Brücke |
|---|---|---|
| ![Stoppie](store/screenshot-3-stoppie.jpg) | ![Wheelie](store/screenshot-4-wheelie.jpg) | ![Brücke](store/screenshot-6-bruecke.jpg) |

![E-Bike im Wheelie](store/screenshot-7-ebike.jpg)

## Was ist neu?

* **3D-Welt mit echten Fotos** (`www/welt.js`, `www/miami.js`; Schalter ANSICHT
  3D / 2D im Menü). Wände, Straße, Sand, Pflanzen, Himmel und Autos haben
  Foto-Texturen, das Licht kommt vom echten Himmels-Foto:
  * **Leute auf dem Trottoir** (`www/leute.js`, Formen aus `tools/leute.py`): sie
    laufen, reden, schauen ins Handy und jubeln oder filmen beim Wheelie und Stoppie.
  * **Supercars** (frei erfunden, keine echten Marken) fahren im Gegenverkehr und
    stehen am Straßenrand und vor den Villen.
  * **Fünf Gegenden im Miami-Stil**, eine Runde ist 4,6 km lang: Strand mit
    Art-déco-Hotels und Neon, Innenstadt am Abend mit nasser Straße, Brücke über
    türkises Wasser, Villen mit Palmen, Sumpf im Gegenlicht. Der Start ist immer
    am Strand, aber jedes Mal woanders. Verkehr, Boote, Möwen und Bahn sind nur
    Kulisse, man kann nicht hineinfahren.
  * **Licht**: Schatten, Spiegelungen auf der nassen Straße, Zimmer hinter den
    Fenstern, Dunst, Lichtstrahlen, Fahrt-Unschärfe bei Tempo. Im Startbildschirm
    ist der Hintergrund leicht unscharf wie bei einer Kamera.
  * **Kamera** hinter dem Scooter, kippt in Kurven mit. Die Kurven sind nur
    Optik: gelenkt wird nicht.
  * **Laden**: Beim ersten Bild werden die Fotos ausgepackt (Balken „MIAMI WIRD
    GELADEN"). Dabei misst das Spiel, wie schnell das Handy ist, und wählt die
    Grafik (sechs Stufen). Unter 33 Bildern pro Sekunde geht es eine Stufe
    hinunter. Geht 3D auf einem Handy nicht, läuft das Spiel in 2D.
  * Die Foto-Dateien `www/foto_*.js` sind erzeugt (`tools/foto_*.py`). Quellen
    und Lizenzen stehen unten bei „Fotos und Modelle".
  * **Fahrer** (`www/figur.js`): Hoodie und Jeans biegen sich mit einem Skelett
    mit, dazu Gesicht (blinzelt), Hände mit Fingern, Turnschuhe, Rucksack und
    drei Helme. Farben und Muster kommen aus CUSTOM. Die Netze in
    `www/figur_daten.js` sind erzeugt: Form in `tools/figur.py` ändern, dann
    `python tools/figur.py` (braucht numpy, scikit-image, fast-simplification).
  * Startbildschirm und CUSTOM-Vorschau sind auch 3D. Physik und Knöpfe sind
    gleich wie in 2D. Benutzt three.js (`www/lib/`, MIT-Lizenz).

* **Realistische Physik** (Schalter im Menü: PHYSIK REAL / ARCADE; ARCADE ist
  genau wie auf dem PyBadge). Mit REAL rechnet das Spiel mit echten Kräften:
  * Gewicht von Fahrer (75 kg) und Scooter, Motor mit Strom- und
    Leistungsgrenze, Luftwiderstand (in der Hocke weniger) und Rollwiderstand.
  * Beschleunigen verschiebt das Gewicht nach hinten, Bremsen nach vorn. Bei
    einer Vollbremsung blockiert deshalb meist das Hinterrad (Bremsspur hinten).
  * Grip: zu viel Kraft = Rad dreht durch oder rutscht. Geländereifen haben
    auf Asphalt weniger Grip, Reifen-Tuning gibt mehr.
  * Wheelie und Stoppie drehen sich um die echte Achse. Das Gleichgewicht
    hängt vom Schwerpunkt ab (in die Knie = tiefer), darum hat jeder Scooter
    einen anderen Wheelie-Winkel. Gas hebt, die Hinterradbremse senkt.
  * Ohne Hände (No-Hander) gibt es weder Gas noch Bremse (auch bei PHYSIK
    ARCADE), mit einer Hand nur die halbe Bremse.
  * Der Dual-Motor verteilt die Kraft nach dem Gewicht auf beide Räder.
* **Software-Hack am Laptop** (Tuning → HACKEN, gratis, aber man muss es
  können): Ein Laptop hängt am Scooter. In 3 Schritten (Firmware auslesen,
  Tempo-Sperre entfernen, neu flashen) tauchen grüne Knöpfe auf dem
  Bildschirm auf, die man antippen muss, bevor der Ring abläuft. Rote
  ALARM-Knöpfe darf man nicht antippen. 3 Fehler = Verbindung getrennt.
  Jeder Hack gibt **+12 km/h und 15 % mehr Leistung, ohne Limit**, wird aber
  jedes Mal schwerer.
  (In echt ist so ein Hack auf der Straße verboten.)
* **Werkstatt** (im Tuning die Reiter AKKU und MOTOR): selber bauen.
  * **Akku:** Zelltyp (18650 billig, 18650, 21700, 21700 Power), wie viele
    Zellen in Reihe (S = Spannung, mehr Tempo) und parallel (P = mehr Strom
    und Reichweite). Das Spiel zeigt Volt, Ah, Wh, Strom, Gewicht und
    Reichweite. Jeder Scooter hat nur Platz für eine bestimmte Zahl Zellen.
  * **Motor:** Statorbreite (mehr Leistung und Drehmoment, schwerer),
    Wicklung (Drehmoment / normal / Speed), Magnete (N35 / N42 / N52),
    Kühlung (keine / Ferrofluid / Lüfter).
  * Ein starker Motor bringt nur etwas mit einem Akku, der genug Strom
    liefert, und umgekehrt. Mehr Gewicht macht langsamer.
* Die Zahl bei **TOP** (Menü, Tuning) und **TUNING** (während der Fahrt) ist
  genau das Spitzentempo, das man erreicht, in ARCADE und REAL, in jedem
  Fahrmodus. Bei hohem Tempo legt sich der Fahrer flach über den Lenker,
  dann drückt der Fahrtwind den Scooter auf die Straße.
* **Fahrmodi ECO / DRIVE / SPORT** (Schalter im Menü und während der Fahrt
  oben rechts): ECO = halbe Kraft und 60 % Tempo (auch mit Hack), DRIVE =
  normal, SPORT = 35 % mehr Kraft.
* **Dual-Motor an/aus** (Schalter 2 MOT / 1 MOT daneben): aus = nur der
  hintere Motor, weniger Kraft und weniger Grip beim Anfahren.
* Beim Anfahren sucht der Fahrer selbst die beste Haltung (wie weit nach vorn,
  wie tief in die Knie), der Controller hat eine Schlupf-Regelung, und bei
  hohem Tempo duckt sich der Fahrer gegen den Wind.

* **Stoppie:** Das Heck geht hoch und der Scooter rollt nur noch auf dem
  Vorderrad. Ab 12 km/h **BREMSE halten und WHEELIE drücken** (ein Knopf für beides: ohne Bremse gibt es einen Wheelie), dann balancieren:
  nur mit der Bremse: **BREMSE halten = Heck höher**, **BREMSE loslassen = Heck runter**. Gas braucht es nicht.
  Im Stoppie treibt der Motor nicht, der Scooter wird also langsamer, und wenn
  er fast steht, kommt das Heck von selbst runter. Nochmal **WHEELIE** = sanft
  landen. Zu weit hoch (über 58 Grad), und du fliegst über den Lenker.
  Tricks (1 Hand, 0 Hand, Knie) gehen auch, aber mit weniger Händen wirkt die
  Bremse schwächer. Der Stoppie hat einen eigenen Rekord.
* **10 Scooter**, jeder fährt anders (Werte ohne Tuning). Die Preise sind die
  echten Ladenpreise (1 Münze = 1 Franken/Euro). Der Ninebot ist der
  Start-Scooter, die anderen muss man sich verdienen:

  | Scooter | Tempo | Anzug | Preis |
  |---|---|---|---|
  | Ninebot Max G3 | 80 km/h | 6,0 m/s² (wie das Original) | gratis (echt 899) |
  | Xiaomi 4 Pro | 70 km/h | 5,5 m/s² | 599 Münzen |
  | Kukirin G4 | 105 km/h | 7,5 m/s² | 749 Münzen |
  | VSETT 10+ | 115 km/h | 9,2 m/s², Dual-Motor ab Werk | 2199 Münzen |
  | Kaabo Wolf Warrior 11 | 118 km/h | 9,5 m/s², Dual-Motor ab Werk | 2799 Münzen |
  | Apollo Phantom | 120 km/h | 9,8 m/s², Dual-Motor ab Werk | 2899 Münzen |
  | Segway GT2 | 112 km/h | 9,0 m/s², Dual-Motor ab Werk | 3999 Münzen |
  | NAMI Burn-E 2 Max | 140 km/h | 11,5 m/s², Dual-Motor ab Werk | 4290 Münzen |
  | Dualtron Thunder 3 | 135 km/h | 11,0 m/s², Dual-Motor ab Werk | 4790 Münzen |
  | Dualtron X Limited | 125 km/h | 10,5 m/s², Dual-Motor ab Werk | 7990 Münzen |
* **6 E-Bikes** (Reiter **E-BIKES** im Menü), gebaut nach echten Maßen (Radstand,
  Sitzhöhe, Räder, Gewicht). Ab Werk haben fast alle die gleiche **Tempo-Sperre**
  wie die echten für die Straße:

  | E-Bike | Tempo gesperrt | Tempo offen | Gewicht | Preis | Sperre aufmachen |
  |---|---|---|---|---|---|
  | Super73-RX | 25 km/h | 50 km/h | 37 kg | 3495 Münzen | Off-Road-Modus in der App, 20 |
  | Sur-Ron Light Bee X | 45 km/h | 75 km/h | 57 kg | 4690 Münzen | Drossel-Kabel, 10 |
  | Talaria Sting R MX4 | 45 km/h | 85 km/h | 66 kg | 5190 Münzen | Drossel-Stecker, 10 |
  | Specialized Turbo Levo | 25 km/h | 55 km/h | 24 kg | 5499 Münzen | Tuning-Chip, 190 |
  | Sur-Ron Ultra Bee | keine Sperre | 90 km/h | 85 kg | 6499 Münzen | – |
  | Stark VARG MX 1.2 | keine Sperre | 135 km/h | 118 kg | 12490 Münzen | – |

  Der **Stark VARG** ist nach Fotos und Datenblatt vom Hersteller gebaut: Radstand
  1487 mm, Sitzhöhe 960 mm, Räder 21/19 Zoll, 60 PS, Akku 7,2 kWh mit 360 Volt,
  Handy als Anzeige am Lenker, kein Licht. Das Spitzentempo gibt der Hersteller
  nicht an: 135 km/h ist geschätzt (nach Berichten von Fahrern).

  Auf dem E-Bike **sitzt** der Fahrer: Füße auf den Rasten (beim Turbo Levo auf den
  Pedalen, beim Gasgeben tritt er mit), bei Tempo legt er sich flach. Im
  Stoppie steht er auf.
  Weil Räder, Radstand und Schwerpunkt anders sind, liegt auch der
  Gleichgewichtspunkt anders als beim Scooter (Physik REAL).
* **Tricks auf dem E-Bike** (anders als auf dem Scooter, ohne No-Hander):

  | Knopf | Trick | Punkte pro Meter |
  |---|---|---|
  | 1 HAND (halten) | Einhänder | 1 |
  | KNIE (antippen) | **Knie auf Sitz**: jedes Antippen wechselt das Knie. Gas und Bremse gehen weiter. Fertig mit STEHEN oder beim Landen | 3 |
  | STEHEN (halten) | im Wheelie steht der Fahrer aufrecht hinter dem Bike, die Füße hinten auf dem Kotflügel, die Arme gestreckt (flach und im Stoppie: ein Fuß auf dem Sitz) | 1 |
  | STEHEN + 1 HAND | stehend mit einer Hand | 4 |
  | KNIE + 1 HAND | Knie auf Sitz mit einer Hand | 8 |

* **Fender Scrape** (nur E-Bikes): Man kommt viel weiter nach hinten als mit dem
  Scooter, bis über senkrecht (je nach Bike 89 bis 98 Grad). Dort schleift der
  Kotflügel mit Funken auf der Straße und stützt das Bike ab. Der Balken zeigt
  es: orange = weit hinten, **blau = SCRAPE**, rot = gleich überschlägt es dich.
  Mit kurzem Gas-Tippen bleibt man dort, die Bremse holt das Vorderrad herunter,
  zu viel Gas = Sturz. Das gibt 6 Punkte pro Meter zusätzlich zum Trick. Der Turbo
  Levo hat dafür ein Steckschutzblech, die Super73 einen Kennzeichen-Halter.
* **Münzen** sind schwer verdient: ½ Münze pro Meter Wheelie, 1 pro Meter
  Stoppie und ¼ der Trick-Punkte, nur wenn sauber gelandet wird. Teile in der
  Werkstatt und Tuning kosten ebenfalls mehr (Tuning-Stufen 150/350/700,
  Dual-Motor 600).
* **Der Fahrer lebt (E-Bikes und E-Scooter):** Im Wheelie reißt er zuerst hoch,
  lehnt sich beim Gasgeben nach hinten und beim Bremsen nach vorn oder in die Knie
  und hält seitlich dagegen. Auf dem E-Bike rutscht er dazu auf dem Sitz vor und
  zurück und nimmt ab und zu kurz einen Fuß von der Raste, auf dem E-Scooter
  federn die Knie und das freie Bein schwingt mit. Beim Gasgeben dreht die rechte
  Hand am Griff, das Handgelenk kippt mit. Das ist nur Animation, die Fahr-Physik
  bleibt genau gleich (`leben()` in `game.js`).
* **Trick-Animation:** Sobald im Wheelie oder Stoppie ein Trick startet, springt
  der Trick-Name mit bunten Strahlen auf, Sterne fliegen weg, in 3D zoomt die
  Kamera kurz rein. Beim Einhänder hängt der linke Arm ruhig herunter; auf dem E-Bike ganz hinten schleift die Hand auf der Straße (Hand Scrape), beim
  No-Hander klatscht der Fahrer über dem Lenker in die Hände (mit Ton). Beim
  Knie-Trick federt er und hat beide Füße auf dem Trittbrett. Nach der Landung fliegen die gewonnenen Münzen zum Zähler, der
  dabei hochzählt.
* **Sturz als Ragdoll:** Der Fahrer fliegt mit schlaffen Gliedern durch die Luft,
  prallt auf und überschlägt sich. Der Scooter fliegt als eigener Körper davon,
  dazu Trümmer, Funken, Staub, Aufprall-Töne und kurze Zeitlupe. Je mehr Tempo,
  desto wilder; jeder Sturz ist anders. Nach 1 Sekunde kann man neu starten.
* **Tuning** für jeden Scooter einzeln, 4 Teile mit je 3 Stufen und der Dual-Motor:

  | Teil | bringt pro Stufe |
  |---|---|
  | Motor | +4 bis +13 km/h, je nach Scooter |
  | Controller | +2 km/h und mehr Anzug |
  | Akku | +2 km/h und stärkerer Boost |
  | Reifen | +2 km/h und bessere Bremse |
  | Dual-Motor (einmal) | +5 km/h und viel mehr Anzug (+2,5 m/s²). Beim Burnout rauchen dann beide Reifen. Die großen Scooter haben ihn schon. |

* **Tuning beim E-Bike** wie bei echten, und man sieht es am Bike:

  | Teil | bringt |
  |---|---|
  | Tempo-Sperre (einmal) | Bike ist offen. Auch der erste Software-Hack macht sie auf |
  | Alpha-Upgrade (nur Stark VARG, einmal) | 80 statt 60 PS wie beim echten Alpha: +10 km/h und viel mehr Anzug |
  | Ritzel / Kettenblatt | längere Übersetzung: +3 bis +6 km/h pro Stufe, aber weniger Zug unten (größer und gold) |
  | Controller | mehr Ampere: viel mehr Anzug, +2 km/h (blauer Kasten mit Kühlrippen) |
  | Stärkerer Akku (48, 60, 72, 88 oder 420 Volt) | +3 bis +8 km/h, stärkerer Boost (neue Schrift auf dem Akku) |
  | Motor | +3 bis +7 km/h und mehr Zug |
  | Reifen + Bremsen | mehr Grip, bremst besser (ab Stufe 2 glatte Straßenreifen) |

  Die Werkstatt (Akku und Motor selber bauen) und der Software-Hack gehen auch
  mit den E-Bikes. In echt darf man mit einem offenen E-Bike nur auf
  Privatgelände fahren, das steht auch im Spiel.

* **Scooter nach den echten Vorbildern gebaut** (2D und 3D, nach Fotos): der
  Ninebot schlank mit roten Federn, der Xiaomi ganz schlicht in Grau, der
  Kukirin kantig mit dicker schwarzer Lenkstange, Federbein vorn, Fußstütze und
  orangen Details, der VSETT schwarz mit orangen Federn vorn und hinten, der
  Kaabo mit Motorrad-Gabel bis zum Lenker, Doppel-Scheinwerfer und
  Gepäckträger, der Apollo mit großem Bügel vorn und bunter LED-Leiste an der
  Lenkstange, der Segway mit langem flachem Trittbrett und großer
  Titan-Gussform, der NAMI mit Gitterrohr-Rahmen und langer Gabel, der Thunder
  mit hohem Akku-Kasten und eisblauer LED, der Dualtron X mit riesigem
  Akku-Kasten, dicker Lenksäule, fetten Reifen und liegenden Federbeinen.
* **CUSTOM** (Knopf im Menü, alles gratis): links stellst du ein, rechts siehst
  du es gleich groß in der Vorschau. **ZUFALL** würfelt die ganze Seite neu.

  | Seite | Was man einstellen kann |
  |---|---|
  | **Fahrer** (gilt für alle Scooter und E-Bikes) | Helm (offen, Integral, Motocross), Helm-Farbe (oder wie der Scooter), Visier/Brille, Jacke, Muster (Streifen, uni, doppelt, Rennstreifen in Helm-Farbe), Hose, Schuhe, Hautfarbe |
  | **Scooter / E-Bike** (jedes einzeln) | Farbe (14, auch Regenbogen), Felgen, Bremssättel, LED unter dem Trittbrett (leuchtet auch auf die Straße), Rauchfarbe beim Burnout (auch Regenbogen) |

  Am Anfang hat jeder Scooter seine echte Farbe (z.B. Ninebot schwarz, Kukirin
  grau, Segway titan, Dualtron schwarz mit eisblauen Details).
  Mit der Tastatur: Pfeile hoch/runter = Zeile, links/rechts = ändern,
  C = anderer Reiter, Enter = fertig.
* **Bessere Grafik:** alles wird scharf in der Auflösung vom Handy gezeichnet,
  der Hintergrund bewegt sich in mehreren Ebenen (Wolken, Hochhäuser, Häuser,
  Gehweg, Straße), die Räder drehen sich.
* **Realistischer** (nur fürs Auge und Ohr, die Fahr-Physik bleibt gleich):
  weicher Reifenrauch, Bremslicht und Scheinwerfer, Bremsscheiben, Asphalt mit
  Rissen, weiche Schatten und Sonnenlicht. Der Fahrer lehnt sich beim Gasgeben
  nach vorn und beim Bremsen nach hinten. Bei einer Vollbremsung quietschen die
  Reifen und es bleibt eine Bremsspur. Kurz vor dem Umkippen schleift das Heck
  und sprüht Funken (Warnung!). Der Motor klingt wie ein E-Motor (Summen und
  Sirren), dazu kommt Fahrtwind.
* **Touch-Knöpfe:** links WHEELIE / 1 HAND / 0 HAND / KNIE (die kleinen Kreise
  unten sind Knie + Hand zusammen), rechts GAS und BREMSE. Auf dem E-Bike heißen
  sie WHEELIE / 1 HAND / KNIE / STEHEN.
  **BURN** drückt Gas und Bremse zusammen: im Stand halten, bis
  „BREMSE LOS = BOOST!" blinkt, dann den Finger **auf GAS schieben** (nicht loslassen).
* Am Computer geht auch die Tastatur: X = Gas, C = Bremse, C + Pfeil hoch = Stoppie,
  Pfeile = Wheelie und Tricks, Enter = Start/Pause.

## Ausprobieren

**Im Browser:** `handy/www/index.html` öffnen (oder `npm start` im Ordner `handy`).

**Auf dem Handy:** Bei jedem Push baut GitHub die App automatisch
(`.github/workflows/android.yml`). Auf GitHub unter **Actions** → letzter Lauf →
**Artifacts** liegt `escooter-wheelie-apk`. Die `app-debug.apk` darin aufs Handy
laden und antippen („Aus unbekannten Quellen installieren" erlauben).

## In den Google Play Store

1. **Entwicklerkonto** auf <https://play.google.com/console> anlegen (einmalig
   25 US-Dollar, ab 18 Jahren, sonst über die Eltern).
2. **Schlüssel machen** (nur einmal, und **gut aufbewahren** – ohne ihn gibt es
   später keine Updates):

   ```sh
   keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   base64 -w0 upload.jks > upload.txt
   ```

   Auf GitHub unter *Settings → Secrets and variables → Actions* vier Secrets anlegen:
   `KEYSTORE_BASE64` (Inhalt von `upload.txt`), `KEYSTORE_PASSWORD`, `KEY_ALIAS`
   (`upload`) und `KEY_PASSWORD`. Die Schlüssel-Datei **nie** ins Repo legen.
3. Der nächste Lauf unter **Actions** liefert `escooter-wheelie-aab` mit der
   signierten `app-release.aab`. Diese Datei in der Play Console hochladen.
4. In der Play Console noch ausfüllen: Beschreibung, Icon
   ([`store/icon-512.png`](store/icon-512.png)), Screenshots (Ordner [`store/`](store/)),
   Altersfreigabe, Datenschutz (das Spiel sammelt keine Daten und braucht kein Internet).
5. Neue Privat-Konten müssen zuerst einen **geschlossenen Test mit 12 Testern
   über 14 Tage** machen, erst dann darf die App öffentlich werden.

Vor dem **ersten** Hochladen prüfen:

* **App-Kennung** `ch.escooter.wheelie` (in `capacitor.config.json` und
  `android/app/build.gradle`). Sie lässt sich nach dem ersten Hochladen nie mehr ändern.
* **Scooter- und E-Bike-Namen:** „Ninebot", „Xiaomi", „Kukirin", „VSETT", „Kaabo", „Apollo", „Segway", „NAMI", „Dualtron", „Specialized", „Super73", „Sur-Ron", „Talaria" und „Stark"
  sind geschützte Marken, und Scooter und E-Bikes sehen den echten Modellen ähnlich. Google kann Apps ablehnen,
  die fremde Markennamen benutzen. Die Namen (`name`) und die Schriftzüge auf
  den Scootern (`label`) stehen ganz oben in `www/game.js` bei `SCOOTERS` (Schrift auf den
  E-Bikes: `www/ebike.js`) und
  sind in einer Minute geändert.
* Für jedes Update `versionCode` in `android/app/build.gradle` um 1 erhöhen.

## Für Entwickler

```
handy/
  www/index.html, www/game.js   das ganze Spiel (ohne Bibliotheken)
  www/ebike.js                  die E-Bikes: Maße, Bauteile, 2D- und 3D-Bild
  android/                      Android-Projekt (Capacitor): Querformat, Vollbild
  tools/icon.js, tools/icons.py Icon aus dem Spiel erzeugen
  tools/store_bilder.js        Bilder für den Play Store aus dem Spiel erzeugen
  store/                        Icon 512 px und Screenshots für die Play Console
```

```sh
cd handy
npm install
npx cap sync android                       # www/ in die App kopieren
cd android && ./gradlew assembleDebug      # braucht Android SDK + Java 21
```

Die Einstellungen (Physik, Preise, Tuning) stehen ganz oben in `www/game.js`.

## Fotos und Modelle

Diese Namen müssen genannt werden (Lizenz CC BY 4.0,
<https://creativecommons.org/licenses/by/4.0/>). Sie stehen auch klein auf dem
Lade-Bild. Alle Modelle wurden für das Spiel verkleinert und umgefärbt.

| Modell | Von |
| --- | --- |
| [Generic passenger car pack](https://sketchfab.com/3d-models/20f9af9b8a404d5cb022ac6fe87f21f5) | comrade1280 |
| [Generic civil service vehicles pack](https://sketchfab.com/3d-models/8ff2a13f30914932a70c7950cfa58465) | comrade1280 |
| [Fictional supercar - V12 Goblin](https://sketchfab.com/3d-models/0a20e49ad5774d778567cb5c3f345786) | ollitei |
| [Concept Car 039 - public domain](https://sketchfab.com/3d-models/f17b9d37e0e34f15b4c2e417a98f5ed6) | unityfan777 |
| [Concept Car 038  - public domain](https://sketchfab.com/3d-models/0b4ca2a15ba7478db2a42ac9f0e687bf) | unityfan777 |
| [Coconut Palm](https://sketchfab.com/3d-models/26e787f2ff2e4c0fb004c3b0210805a3) | evolveduk |
| [Date Palm](https://sketchfab.com/3d-models/11acf710e6c149daa8d6fb8cdc5d087f) | evolveduk |
| [Mediteranean Palm](https://sketchfab.com/3d-models/8faa75286efe4c209ec2c6ee74c678a9) | BaptisteBerard |
| [Hi rise apartment building](https://sketchfab.com/3d-models/f8c0a550cd1e441f85b46caeba6632f3) | aitortilla01 |
| [Low rise wall to wall office building](https://sketchfab.com/3d-models/dcf171dca9174000a0fa8d44660253d0) | aitortilla01 |
| [Mid rise wall to wall office building](https://sketchfab.com/3d-models/4d2c3f3450ef4e849056b88b49873ce2) | aitortilla01 |

Alles andere ist frei (CC0): Himmel, Pflanzen, Straßen-Sachen und viele
Oberflächen von [Poly Haven](https://polyhaven.com), der Rest der Oberflächen von
[ambientCG](https://ambientcg.com). Die Neon-Schriften benutzen Tilt Neon,
Yellowtail, Pacifico, Limelight, Monoton, Righteous und Bebas Neue (SIL Open Font
License). Hotel- und Firmennamen im Spiel sind erfunden.
