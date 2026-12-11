# Livingcrush – Prototyp

Eine Website, ein Motor, mehrere „Welten“ (Bereiche fürs Zuhause). Hieß bis 11.12.2026 Wallcrush.
Klickbarer Prototyp, nur zum Anschauen, nicht öffentlich (noindex). Plan: `plan/WELTEN-PLAN.md` im Projektordner.

## Starten

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # statischer Export nach out/ (läuft auf jedem Webspace, z. B. Hostinger)
```

## Welten und Adressen (Stand Schritt 2, 11.12.2026, erster Vorschlag)

| Welt | Adresse | Stand |
| --- | --- | --- |
| An der Wand (Poster) | `/wand/`, auch die Startseite `/` | läuft auf dem Motor |
| Im Wohnzimmer (Möbel, Teppiche) | `/wohnen/`, Vorschau nur mit Zugangscode (`/wohnen/#k=<Code>`) | läuft auf dem Motor, Testdaten |
| Unter freiem Himmel | noch keine | steht blass im Menü („später“) |

Weitere Adressen der Wand-Welt: `/wand/<stilwelt>/` (Einstieg aus einem Video), `/wand/motiv/<slug>/`,
`/wand/wandset/`, `/wand/quiz/`. `/wand/?anker=<slug>` öffnet die Wand sortiert nach einem Motiv.

Weitere Adressen der Wohnzimmer-Welt: `/wohnen/<bereich>/` (`sofas-sessel`, `tische`, `licht-deko`, `teppiche`),
`/wohnen/?anker=<slug>` (Wand sortiert nach einem Teil), `/wohnen/?teil=<slug>` (Einzelansicht auf der Wand).

Welten wechselt man über das Menü hinter dem Logo (kein Reiter, damit niemand beim Einstieg erschlagen wird).

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `lib/motor/typen.ts` | Was eine Welt, ein Teil, ein Bereich ist |
| `lib/motor/layout.ts` | Layout der Wand: Stöbern (Bereiche, fester Seed) und Kombi (Anker in der Mitte, Rest nach Passung) |
| `lib/motor/passung.ts` | „Passt zu“: Farbe, Stilgruppe, Material, Preislage (aus der Kombi-Wand des Konzept-Vergleichs) |
| `lib/welten/index.ts` | Liste der Welten, Marke, Claim |
| `lib/welten/wand.ts`, `wohnen.ts` | Einstellungen je Welt: Name, Akzentfarbe, Bereiche, Wandplan, Funktionen, Texte |
| `lib/welten/pfade.ts` | Alle Adressen an einer Stelle |
| `components/Wand.tsx` | Der Motor im Browser: Ziehen, Ausgleiten, Anker, Overlay mit Übergang, Merkliste |
| `components/WeltMenue.tsx` | Logo oben links = Menü der Welten |
| `components/WeltSeite.tsx` | Seite einer Welt (setzt Akzentfarbe, zeigt Wand oder Platzhalter) |
| `components/welten/` | Was eine Welt zusätzlich mitbringt (Wand: Motivansicht, Leiste mit Drop/Quiz/Kamera, Wandset. Wohnen: Tor für die verschlüsselten Daten, Einzelansicht eines Möbels) |
| `scripts/wohnen-daten.mjs`, `public/daten/wohnen.enc` | Testdaten der Wohnzimmer-Welt, verschlüsselt (siehe unten) |
| `lib/motive.ts`, `lib/daten.ts` | 40 Demo-Motive, Stilwelten (Welt „An der Wand“) |
| `data/farben-wand.json` | Gemessene Farben der Poster (`node scripts/farben.mjs`), Grundlage der Passung |
| `components/MotivDetail.tsx` | Motivansicht (Overlay und eigene Seite) |
| `public/motive/` | Bilder: `klein/` 420px für die Wand, `gross/` 1100px für die Motivansicht |

### Eine neue Welt anlegen

1. `lib/welten/<name>.ts` nach dem Muster von `wand.ts` (Teile, Bereiche, Wandplan, Akzentfarbe, Texte).
2. In `lib/welten/index.ts` in `WELTEN` eintragen, Slug in `WeltSlug` (`lib/motor/typen.ts`) ergänzen.
3. Falls die Welt eine eigene Einzelansicht oder Leiste braucht: `components/welten/<name>.tsx` und in `components/welten/index.ts` eintragen.

### Kombi-Wand (Anker)

`funktionen.anker` der Welt steuert, wie ein Teil zum Anker wird: `'tipp'` (Wohnen, Schritt 2: Antippen sortiert die Wand)
oder `'ansicht'` (Wand: Knopf „Wand danach sortieren“ in der Motivansicht, erster Vorschlag). Die Wand zeigt dann jedes Teil
einmal, die passendsten am nächsten, die besten 6 mit „passt X %“. Der Chip oben links hebt die Sortierung wieder auf.

Im Wohnzimmer hängt um den Anker zuerst je Art das Teil, das am besten passt (bester Teppich, Couchtisch, Leuchte …,
`kombiReihe` in `lib/welten/wohnen.ts`), danach alles andere. Tipp auf den Anker öffnet die Einzelansicht, das Herz
an seiner Ecke merkt ihn direkt. Auf dem Handy sind die Karten der Kombi-Wand etwas kleiner (`einheit.kombiHandy`), damit
man um den Anker mehr sieht.

### Wohnzimmer-Welt: Testdaten nur verschlüsselt

Repo und Vorschau-Adressen sind öffentlich. Solange es keine Freigabe des Händlers gibt (Partnerprogramm, Feed), stehen
dessen Titel, Preise und Bildadressen nirgends im Klartext:

- Klartext liegt nur lokal unter `data/wohnen/` (gitignored) bzw. im Projektordner (`raum-test/testdaten/` und
  `livingcrush/testdaten/` für die Raumfotos und ihre Teile).
- `WOHNEN_KEY=<Code> node scripts/wohnen-daten.mjs` packt daraus `public/daten/wohnen.enc` (AES-256-GCM) und bestimmt
  dabei Stilgruppe, Material und Preislage je Teil.
- Der Code steht nur im Vorschau-Link hinter `#k=` (wird nicht an den Server geschickt) und nie im Repo. Der Browser
  packt die Daten damit aus (`Tor` in `components/welten/wohnen.tsx`) und merkt sich den Code auf dem Gerät.
- Bilder: Originalfotos des Händlers, direkt von dessen Bildserver, kein Freisteller. **Zuschnitt nur in der Vorschau**
  (Jannik, 11.12.2026): Karten zeigen je nach Teil einen Ausschnitt (quer, quadratisch oder das ganze Foto), Raumfotos
  hängen als breite Kacheln. Live nur mit Freigabe des Händlers. Schalter: `ZUSCHNITT` in `lib/welten/wohnen.ts`.
  Einzelansicht und Raum-Ansicht zeigen immer das ganze Foto.
- Raumfotos (11.12., erster Vorschlag): Einschub der Art `raum` (`Welt.raeume`). Rund um das Foto hängen die Teile, die
  darauf zu sehen sind (`lib/motor/layout.ts`, zweiter Durchlauf). Tipp öffnet die Raum-Ansicht (`?raum=…`) mit Punkten
  auf den Teilen. In der Welt „An der Wand“ sind es die eigenen Raumfotos mit einem Poster an der Wand
  (`lib/einschuebe.ts`); sie ersetzen dort Texttafeln, Riss, Loch und Abdruck.
- Kein Partner-Link: Der Knopf „Bei … ansehen“ führt ohne Partner-Kennung zur Produktseite.
- Bilder des Händlers (Wandbilder, Poster) sind nicht dabei, die gehören in die Welt „An der Wand“.
- Keine eigene Seite je Teil (dafür müssten die Daten im Klartext ins HTML). Kommt mit dem echten Feed.

### Vorläufig

- Logo `public/logo/kombi.svg`: LIVINGCRUSH gesetzt in Inter Tight Black, angelehnt an das Wallcrush-Logo. Kein finales Logo.
- Akzentfarbe Wohnen (Kobaltblau `#2447d8`) und Claim „Find your sofa crush“ sind Vorschläge.
- Favicon und App-Icon sind noch die von Wallcrush (Bildmarke passt weiter).
- Merkliste: ein Speicher für alle Welten (`lc-gemerkt-v1`, Einträge `welt:id`). Die gemeinsame Ansicht „Mein Zuhause“ kommt in Schritt 3.

## Erste Vorschläge (Runde 2, 8.12.2026)

| Feature | Wo |
| --- | --- |
| Wandset aus bis zu 5 Favoriten, 4 Anordnungen zum Wischen | `/wandset/`, `lib/wandset.ts`, `components/WandsetAnsicht.tsx` |
| Trust-Icons pro Partner (Demo-Werte, markiert) | `lib/partner.ts`, `components/TrustIcons.tsx` |
| AR in echter Größe (Einzelbild / Wandset), Hinweis in Instagram/TikTok | `components/ArSheet.tsx`, `lib/glb.ts` (GLB wird im Browser gebaut) |
| Stilwelt-Zonen mit Wandton + Namen | `lib/welten/wand.ts` (`plan.regionen`), `components/Wand.tsx` |
| Hinweis „Wandset bauen / AR“ ab 10 Favoriten oder nach 60 s (ab 2 Favoriten), einmal pro Sitzung | `components/Wand.tsx` |
| Ähnliches wandert heran: nach dem Merken rücken bis zu 4 ähnliche Motive (gleiches Format) neben die Karte | `components/Wand.tsx` (`lasseHeranwandern`) |
| Licht im Raum: Schalter Tag/Abend (Wandton, Schatten, Lichtschein), gespeichert in localStorage | `app/layout.tsx`, `app/globals.css` |

Abweichung vom Designsystem: Logo auf dem Handy 22px statt 28px hoch, damit Licht-Schalter und Merkliste daneben passen.

AR ist nur in der 3D-Vorschau getestet, nicht auf einem echten iPhone/Android.

## Einschübe in der Wand (erster Vorschlag, 10.12.2026)

Damit die Wand nicht nur aus Postern besteht: 7 Stellen ohne Poster. 4 ruhige Tafeln mit Rahmen (Wegweiser, die per Tippen sanft zur Stilwelt gleiten und sie kurz hervorheben), 1 Riss, 1 Loch mit Ziegeln, 1 Abdruck mit Nagel, jeweils mit Saalschild. „Gerade beliebt in …“ ist seit Runde 2 ein schräger pinker Sticker (`components/BeliebtEtikett.tsx`).

| Was | Wo |
| --- | --- |
| Texte, Arten, Positionen (pflegbar) | `lib/einschuebe.ts` |
| Layout: Karten machen Platz, Pfeil + {richtung} automatisch | `lib/motor/layout.ts` |
| Darstellung | `components/Einschub.tsx`, `app/globals.css` (`.einschub…`) |

## Bewusst nicht drin

Keine Suche, keine Filter, keine Preise, kein KI-Generator / Warteliste. AR („An meiner Wand ansehen“) ist nur als Platz in der Motivansicht vorgemerkt (`.ar-platz`). Händler-Links sind Demo-Links.

## Offene Punkte

- Impressum und Datenschutz sind Platzhalter (gelb markiert).
- Vercel Hobby ist nur für nicht-kommerzielle Nutzung. Vor dem Livegang mit Affiliate-Links: Vercel Pro oder Umzug (statischer Export in `out/`).
