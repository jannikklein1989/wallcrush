/** Position der freien Wandfläche im 4:5-Foto. Die Wandbreite ist anhand der Möbel geschätzt. */
type Raum = { name: string; foto: string; wandBreiteCm: number; mitteX: number; unterkanteY: number };
function raum(pfad: string, name: string, wandBreiteCm = 245, mitteX = 49.5, unterkanteY = 54): Raum {
  return { name, foto: `/raeume/${pfad}.webp`, wandBreiteCm, mitteX, unterkanteY };
}

export const RAUMGRUPPEN = [
  {
    name: 'Wohnzimmer',
    varianten: [
      raum('wohnzimmer/01-wg-tapete', 'WG mit Tapete', 320, 49, 56),
      raum('wohnzimmer/02-gruenderzeit', 'Gründerzeit', 310, 52, 55),
      raum('wohnzimmer/03-dachgeschoss', 'Dachgeschoss', 290, 50, 53),
      raum('wohnzimmer/04-sixties', 'Sixties', 265, 50, 49),
      raum('wohnzimmer/05-kleines-studio', 'Kleines Studio', 285, 52, 52),
      raum('wohnzimmer/06-loft-ecksofa', 'Loft mit Ecksofa', 310, 45, 54),
      raum('wohnzimmer/07-siebziger', 'Siebziger', 245, 50, 51),
      raum('wohnzimmer/08-farbiger-altbau', 'Farbiger Altbau', 280, 50, 50),
      raum('wohnzimmer/09-mineralisches-luxusloft', 'Mineralisches Loft', 300, 50, 56),
      raum('wohnzimmer/10-architektenwohnung', 'Architektenwohnung', 330, 55, 50),
      raum('01-berliner-wg', 'Berliner WG'),
      raum('02-kreuzberg-midcentury', 'Kreuzberg Mid-Century'),
      raum('03-skandinavisch', 'Skandinavisch'),
      raum('04-japandi', 'Japandi'),
      raum('05-vintage-salbei', 'Vintage in Salbei'),
      raum('06-achtziger-jahre', 'Design der Achtziger'),
      raum('07-industrial', 'Industrial'),
      raum('08-pariser-altbau', 'Klassischer Altbau'),
      raum('09-mineralisch-luxus', 'Architekten-Altbau'),
      raum('10-galerie-luxus', 'Galerie-Luxus'),
    ],
  },
  {
    name: 'Essbereich',
    varianten: [
      raum('essbereich/01-wg-kueche', 'WG-Küche', 260, 52, 54),
      raum('essbereich/02-altbau-essnische', 'Altbau-Essnische', 245, 49, 54),
      raum('essbereich/03-mid-century', 'Mid-Century', 230, 51, 53),
      raum('essbereich/04-architekten-essbereich', 'Architektenwohnung', 305, 53, 58),
      raum('essbereich/05-landhaus', 'Landhaus', 235, 54, 54),
      raum('essbereich/06-tapeten-esszimmer', 'Esszimmer mit Tapete', 255, 47, 57),
      raum('essbereich/07-industrie-loft', 'Industrie-Loft', 235, 54, 56),
      raum('essbereich/08-fensterbank-diner', 'Diner am Fenster', 235, 46, 50),
      raum('essbereich/09-japanisch-reduziert', 'Japanisch reduziert', 240, 46, 54),
      raum('essbereich/10-mediterran', 'Mediterran', 255, 53, 54),
    ],
  },
  {
    name: 'Schlafzimmer',
    varianten: [
      raum('schlafzimmer/01-berliner-wg', 'Berliner WG', 235, 52, 57),
      raum('schlafzimmer/02-klassischer-altbau', 'Klassischer Altbau', 235, 47, 57),
      raum('schlafzimmer/03-luxus-suite', 'Luxus-Suite', 225, 53, 53),
      raum('schlafzimmer/04-nordisches-holzhaus', 'Nordisches Holzhaus', 245, 60, 53),
      raum('schlafzimmer/05-mediterranes-landhaus', 'Mediterranes Landhaus', 235, 53, 53),
      raum('schlafzimmer/06-industrie-loft', 'Industrie-Loft', 220, 49, 54),
      raum('schlafzimmer/07-japanisches-stadthaus', 'Japanisches Stadthaus', 220, 56, 55),
      raum('schlafzimmer/08-mid-century', 'Mid-Century', 215, 50, 56),
      raum('schlafzimmer/09-kuestenhaus', 'Küstenhaus', 215, 51, 55),
      raum('schlafzimmer/10-brutalistisches-stadthaus', 'Brutalistisches Stadthaus', 230, 58, 56),
    ],
  },
];

export const BILD_KANTE_CM = 60;

/** Stabile, über alle drei Raumarten verteilte Startansicht für geteilte Motivlinks. */
export function startRaum(motivId: string) {
  const nummer = Math.max(0, (Number.parseInt(motivId.replace(/\D/g, ''), 10) || 1) - 1);
  const gruppe = nummer % RAUMGRUPPEN.length;
  return { gruppe, nr: Math.floor(nummer / RAUMGRUPPEN.length) % RAUMGRUPPEN[gruppe].varianten.length };
}
