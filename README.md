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

## Bewusst nicht drin

Keine Suche, keine Filter, keine Preise, kein KI-Generator / Warteliste. AR („An meiner Wand ansehen“) ist nur als Platz in der Motivansicht vorgemerkt (`.ar-platz`). Händler-Links sind Demo-Links.

## Offene Punkte

- Impressum und Datenschutz sind Platzhalter (gelb markiert).
- Vercel Hobby ist nur für nicht-kommerzielle Nutzung. Vor dem Livegang mit Affiliate-Links: Vercel Pro oder Umzug (statischer Export in `out/`).
