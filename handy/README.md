# E-Scooter Wheelie – Handy-Version 📱

Das gleiche Spiel wie auf dem PyBadge, aber für **Android-Handys** (und jeden
Browser). Die Physik ist 1:1 aus [`code.py`](../code.py) übernommen (gleicher
Wheelie, gleicher Burnout und Boost). Nur Tempo und Anzug hat jeder Scooter
seine eigenen. Neu dazu kommt der **Stoppie**.

| Menü | Custom | Tuning |
|---|---|---|
| ![Menü](store/screenshot-1-menue.png) | ![Custom](store/screenshot-5-custom.png) | ![Tuning](store/screenshot-2-tuning.png) |

| Stoppie | Wheelie |
|---|---|
| ![Stoppie](store/screenshot-3-stoppie.png) | ![Wheelie](store/screenshot-4-wheelie.png) |

## Was ist neu?

* **3D-Welt** (`www/welt.js`; Schalter ANSICHT 3D / 2D im Menü):
  * **Gegenden**, die alle 600 m wechseln: Stadt, Landstraße, Dorf, See, Wald.
    Der Start ist jedes Mal woanders. Stadt mit Altbauten, Loft-, Büro- und
    Wohnhäusern und Hochhäusern; Dorf mit Fachwerk, Chalets, Scheunen, Kirche.
    Dazu Felder, Kühe, Windräder, Segelboote, Leitplanken, Ortsschilder, Verkehr.
    Der Verkehr ist nur Kulisse, man kann nicht hineinfahren.
  * **Himmel und Sonne**: Wolken ziehen, die Sonne wandert zwischen tiefem
    Abendlicht und Mittag, dazu Schatten, Dunst, Lichtstrahlen, Linsenflecken,
    Schneeberge am Horizont.
  * **Kamera** hinter dem Scooter, kippt in Kurven mit, Fahrt-Unschärfe bei Tempo.
    Die Kurven sind nur Optik: gelenkt wird nicht.
  * **Automatische Qualität**: unter 34 Bildern pro Sekunde wird die Grafik in
    zwei Stufen einfacher.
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
* **Münzen** sind schwer verdient: ½ Münze pro Meter Wheelie, 1 pro Meter
  Stoppie und ¼ der Trick-Punkte, nur wenn sauber gelandet wird. Teile in der
  Werkstatt und Tuning kosten ebenfalls mehr (Tuning-Stufen 150/350/700,
  Dual-Motor 600).
* **Trick-Animation:** Sobald im Wheelie oder Stoppie ein Trick startet, springt
  der Trick-Name mit bunten Strahlen auf, Sterne fliegen weg, in 3D zoomt die
  Kamera kurz rein. Beim Einhänder kreist der linke Arm in der Luft, beim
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
  | **Fahrer** (gilt für alle Scooter) | Helm (offen, Integral, Motocross), Helm-Farbe (oder wie der Scooter), Visier/Brille, Jacke, Muster (Streifen, uni, doppelt, Rennstreifen in Helm-Farbe), Hose, Schuhe, Hautfarbe |
  | **Scooter** (jeder einzeln) | Farbe (14, auch Regenbogen), Felgen, Bremssättel, LED unter dem Trittbrett (leuchtet auch auf die Straße), Rauchfarbe beim Burnout (auch Regenbogen) |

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
  unten sind Knie + Hand zusammen), rechts GAS und BREMSE.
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
* **Scooter-Namen:** „Ninebot", „Xiaomi", „Kukirin", „VSETT", „Kaabo", „Apollo", „Segway", „NAMI" und „Dualtron" sind geschützte Marken,
  und die Scooter sehen den echten Modellen ähnlich. Google kann Apps ablehnen,
  die fremde Markennamen benutzen. Die Namen (`name`) und die Schriftzüge auf
  den Scootern (`label`) stehen ganz oben in `www/game.js` bei `SCOOTERS` und
  sind in einer Minute geändert.
* Für jedes Update `versionCode` in `android/app/build.gradle` um 1 erhöhen.

## Für Entwickler

```
handy/
  www/index.html, www/game.js   das ganze Spiel (ohne Bibliotheken)
  android/                      Android-Projekt (Capacitor): Querformat, Vollbild
  tools/icon.js, tools/icons.py Icon und Store-Bilder aus dem Spiel erzeugen
  store/                        Icon 512 px und Screenshots für die Play Console
```

```sh
cd handy
npm install
npx cap sync android                       # www/ in die App kopieren
cd android && ./gradlew assembleDebug      # braucht Android SDK + Java 21
```

Die Einstellungen (Physik, Preise, Tuning) stehen ganz oben in `www/game.js`.
