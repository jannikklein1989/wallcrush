/**
 * Eigenprodukt im Livingcrush-Shop (ERSTER VORSCHLAG): Magnetaufhängung.
 * Alle Werte sind Platzhalter. bestellUrl später z. B. auf einen Stripe Payment Link oder Shopify-Checkout setzen.
 * video: Pfad zu einer MP4 in public/ (z. B. /shop/magnet-erklaer.mp4), null = Platzhalter.
 */
export const MAGNET = {
  name: 'Livingcrush Magnetaufhängung',
  claim: 'Klack. Hängt.',
  inhalt: '1 Set = 2 Magnetpaare für einen Rahmen',
  preis: 9.9, // EUR pro Set, Platzhalter
  platzhalter: true,
  bestellUrl: null as string | null,
  video: null as string | null,
  vorteile: ['Ohne Bohren, ohne Nägel', 'In 10 Sekunden aufgehängt', 'Mietwohnungsfreundlich, rückstandslos ab'],
  schritte: ['Magnet an die Wand kleben', 'Gegenstück auf die Rahmenrückseite', 'Bild ranhalten: klack'],
  bewertung: { sterne: 4.8, anzahl: 128, zitat: 'Endlich keine Löcher mehr in der Altbauwand. Und schief hängt auch nichts.', von: 'Lena, Neukölln' },
};
