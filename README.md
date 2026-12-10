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
| AR in echter Größe (Einzelbild / Wandset), Hinweis in Instagram/TikTok | `components/ArSheet.tsx`, Details im Abschnitt „AR-Ansicht“ |
| Stilwelt-Zonen mit Wandton + Namen, Mini-Karte beim Ziehen | `lib/wand.ts` (`ZONEN`), `components/Wand.tsx` |
| Hinweis „Wandset bauen / AR“ ab 10 Favoriten oder nach 60 s (ab 2 Favoriten), einmal pro Sitzung | `components/Wand.tsx` |
| Ähnliches wandert heran: nach dem Merken rücken bis zu 4 ähnliche Motive (gleiches Format) neben die Karte | `components/Wand.tsx` (`lasseHeranwandern`) |
| Licht im Raum: Schalter Tag/Abend (Wandton, Schatten, Lichtschein), gespeichert in localStorage | `app/layout.tsx`, `app/globals.css` |

Abweichung vom Designsystem: Logo auf dem Handy 22px statt 28px hoch, damit Licht-Schalter und Merkliste daneben passen.

## AR-Ansicht „An meiner Wand ansehen“ (Stand 10.12.2026, erster Vorschlag)

| Gerät | Technik | Bedienung |
| --- | --- | --- |
| Android, Chrome | Eigene Ansicht über WebXR (`components/WandAr.tsx`, `lib/ar-sitzung.ts`, `lib/ar-wand.ts`) | Bild schwebt sofort in echter Größe vor dem Handy, „Festsetzen“, zum Verschieben anfassen und ziehen, ⟲ löst es wieder |
| Android ohne WebXR | Googles AR-Ansicht (Scene Viewer) mit vorab erzeugten Modellen aus `public/ar/` (nur Einzelbild) | Bedienung von Google |
| iPhone, Safari | AR Quick Look mit eigenem USDZ (`lib/ar-modell.ts`) | Bedienung von Apple. Safari kann kein WebXR, eigene Knöpfe sind dort nicht möglich |

Grundsatz und was das Bild an der Stelle hält (Android):

0. **Das Bild ist immer da.** Es gibt keinen Schritt „Wand suchen“ und keine Meldung, dass keine Wand gefunden wurde. Das Bild schwebt starr vor dem Handy, im Abstand, den man zur Wand hat (Vorgabe 2 m, wählbar 1/2/3 m, Wandsets ab 120 cm Breite 3 m). Die Größe stimmt, wenn dieser Abstand stimmt. Liefert das Handy noch gar keine Lage (typisch direkt vor einer weißen Wand), zeigt die Oberfläche das Bild flach in der Bildschirmmitte. „Festsetzen“ heftet es an die Stelle im Raum, dafür braucht das Handy seine Position, aber keine erkannte Wand. Nach dem Festsetzen lässt sich der Abstand in 10-cm-Schritten nachstellen. Erkennt das Handy die Wand doch, sitzt das Bild genau darauf (Bonus).
1. **Wand merken.** Aus den verrauschten Treffern des Handys wird eine ruhige, senkrechte Wandebene gebildet. Der Zielkreis ist der Schnitt des Blicks mit dieser Ebene und funktioniert deshalb auch auf glatten Stellen, an denen das Handy selbst nichts erkennt.
2. **Anker.** Beim Aufhängen wird ein XR-Anker an der erkannten Wandfläche angelegt. Korrigiert das Handy seine Raumkarte, wandert der Anker mit, das Bild bleibt an der Stelle. Geht ein Anker verloren, wird er ersetzt.
3. **Lot und Wandhaftung.** Das Bild hängt immer gerade. Lag die erste Wandschätzung ein paar Zentimeter daneben, gleicht sich das beim Herumgehen aus.
4. **Trackingpausen.** Verliert das Handy die Orientierung, erscheint ein Hinweis. Das Bild bleibt sichtbar und sitzt wieder an seiner Stelle, sobald das Handy sich zurechtfindet.
5. **Genau einmessen.** Wer es genauer will als der angenommene Abstand, kann die Wand über zwei Punkte an der Bodenkante einmessen (Link „Wand lieber genau einmessen“).

Fehlersuche auf dem Handy: `?debug=ar` an die Adresse hängen. Dann zeigt das AR-Sheet ein Protokoll und die Ansicht eine grüne Statuszeile (Tracking, Wand, Anker, Eingabeweg).

### Tests ohne Handy

- `npm run test:ar` prüft die Wandgeometrie (`lib/ar-wand.ts`) in Node.
- `npm run test:ar-sim` (bei laufendem `npm run dev`) spielt die Ansicht in Chromium durch. `scripts/ar-test/webxr-mock.js` ersetzt dafür WebXR durch ein gezeichnetes Zimmer mit Drift, Kartensprüngen, Messrauschen, teilweise erkannten Wänden, Tracking- und Ankerverlust. Gemessen wird, ob das Bild in der wahren Welt an seiner Stelle bleibt. Screenshots landen in `/tmp/ar-sim`.
- Der Simulator ist ein Modell. Er ersetzt keinen Test auf dem echten Gerät: Wie gut ARCore eine bestimmte Wand erkennt, zeigt nur das Handy.

## Bewusst nicht drin

Keine Suche, keine Filter, keine Preise, kein KI-Generator / Warteliste. Händler-Links sind Demo-Links.

## Offene Punkte

- Impressum und Datenschutz sind Platzhalter (gelb markiert).
- Vercel Hobby ist nur für nicht-kommerzielle Nutzung. Vor dem Livegang mit Affiliate-Links: Vercel Pro oder Umzug (statischer Export in `out/`).
