# Wallcrush – Prototyp

Klickbarer Prototyp der Bilderwand (Richtung A „Galeriewand“, Designsystem v0.1).
Nur zum Anschauen, nicht öffentlich (noindex).

## Starten

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # statischer Export nach out/ (läuft auf jedem Webspace, z. B. Hostinger)
```

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `lib/motive.ts` | 40 Demo-Motive (aus `demo-poster/BILDLISTE.md` erzeugt) |
| `lib/daten.ts` | Stilwelten, ähnliche Werke (vorerst Stilwelt + Nachbarn) |
| `lib/wand.ts` | Layout der Wand (deterministisch, Einheit u = Kartenbreite), Startpunkte |
| `components/Wand.tsx` | Ziehen, Ausgleiten, Hinweis-Pille, Zum Start, StilweltChip, Merkliste, Overlay mit Übergang |
| `components/MotivDetail.tsx` | Motivansicht (Overlay und eigene Seite) |
| `app/` | Routen: `/`, `/stil/<slug>/`, `/motiv/<slug>/`, `/impressum/`, `/datenschutz/` |
| `public/motive/` | Bilder: `klein/` 420px für die Wand, `gross/` 1100px für die Motivansicht |

## Erste Vorschläge (Runde 2, 8.12.2026)

| Feature | Wo |
| --- | --- |
| Wandset aus bis zu 5 Favoriten, 4 Anordnungen zum Wischen | `/wandset/`, `lib/wandset.ts`, `components/WandsetAnsicht.tsx` |
| Trust-Icons pro Partner (Demo-Werte, markiert) | `lib/partner.ts`, `components/TrustIcons.tsx` |
| AR in echter Größe (Einzelbild / Wandset), Hinweis in Instagram/TikTok | `components/ArSheet.tsx`, `lib/glb.ts` (GLB wird im Browser gebaut) |
| Stilwelt-Zonen mit Wandton + Namen, Mini-Karte beim Ziehen | `lib/wand.ts` (`ZONEN`), `components/Wand.tsx` |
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
| Layout: Karten machen Platz, Pfeil + {richtung} automatisch | `lib/wand.ts` (`EINSCHUB_LISTE`) |
| Darstellung | `components/Einschub.tsx`, `app/globals.css` (`.einschub…`) |

## Bewusst nicht drin

Keine Suche, keine Filter, keine Preise, kein KI-Generator / Warteliste. AR („An meiner Wand ansehen“) ist nur als Platz in der Motivansicht vorgemerkt (`.ar-platz`). Händler-Links sind Demo-Links.

## Offene Punkte

- Impressum und Datenschutz sind Platzhalter (gelb markiert).
- Vercel Hobby ist nur für nicht-kommerzielle Nutzung. Vor dem Livegang mit Affiliate-Links: Vercel Pro oder Umzug (statischer Export in `out/`).

## Test-Import von Händlerseiten (nur Preview, nicht live)

Zweck: sehen, wie die Wand mit echten Postern aussieht, und die Feed-Anbindung vorbereiten.

- Skript: `scripts/import-shop.mjs` liest eine oder mehrere Listen-/Kategorieseiten (JSON-LD → Next-Daten → HTML-Karten, fehlende Bilder/Preise von den Produktseiten), prüft robots.txt, max. 1 Abruf/Sekunde.
- Ausgabe: `data/import/produkte.json` (gitignored) mit einheitlichen Feldern `id, titel, haendler, bildUrl, preis, waehrung, produktUrl, kategorie, w, h` – dieselben Felder, die ein Affiliate-Feed (Awin/CJ/Daisycon) liefert. Ein Feed ist später nur eine weitere Quelle, die diese Datei schreibt.
- Schalter: `lib/datenquelle.ts`. Gibt es ≥ 5 importierte Produkte, zeigt die Wand sie; `NEXT_PUBLIC_DATENQUELLE=demo` erzwingt die Demo-Motive. Ohne `IMPORT_URLS` ist die Datei leer → Production zeigt immer die Demo.
- Auf Vercel: Umgebungsvariable `IMPORT_URLS` (Komma-getrennt, optional `IMPORT_MAX`) nur für den Preview-Branch setzen. Der Import läuft im `prebuild`.
- Lokal: `npm run import -- "https://…/kategorie/" --max 40`, danach `npx next dev` (nicht `npm run dev`, das leert die Datei ohne IMPORT_URLS).
- Bilder werden nicht kopiert, sondern direkt vom Händler-CDN geladen. Händlerbilder sind urheberrechtlich geschützt: live nur über einen Partner-Feed mit Erlaubnis.
- Grenzen: AR-Ansicht hat für importierte Motive keine vorab erzeugten Modelle; Quiz, „Beliebt“ und Drop verweisen weiter auf Demo-IDs.
- Mehrere Händler: URLs verschiedener Shops in `IMPORT_URLS` mischen; jeder Händler bekommt gleich viele Plätze. `IMPORT_AUSSCHLUSS` (Regex) filtert Nicht-Bilder (Standard: Spiegel, Regale, Rahmen, Deko-Objekte …). Händler-Schalter: `NEXT_PUBLIC_IMPORT_HAENDLER=westwing` bzw. `displate` (leer = beide).
