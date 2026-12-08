/**
 * „Was dein Besuch dazu sagt“ – Sprüche unter den Trust-Icons in der Motivansicht.
 * ERSTER VORSCHLAG. Frei editierbar: Zeilen löschen, ändern oder ergänzen.
 * Regeln: kurz (max. ~90 Zeichen), trocken statt albern, nichts Anzügliches, niemanden runtermachen.
 * Gezogen wird zu 60 % aus der Stilwelt des Motivs, sonst aus ALLGEMEIN.
 */

export const ALLGEMEIN: string[] = [
  'Okay, wer hat dir dabei geholfen? Das ist zu gut.',
  'Seit wann hast du Geschmack?',
  'Ich zieh hier ein. Wo ist das Gästebett?',
  'Sieht aus wie in dem Café, in dem ich mir den Flat White nicht leisten kann.',
  'Ist das von jemandem, den ich kennen müsste?',
  'Sag mir bitte, wo du das herhast. Jetzt.',
  'Deine Wohnung hat jetzt offiziell eine Persönlichkeit.',
  'Endlich hängt hier was anderes als die IKEA-Uhr.',
  'Das ist so ein Bild, über das man auf Partys redet.',
  'Lowkey das Beste an deiner Wohnung.',
  'Kurz dachte ich, ich steh in einer Galerie in Neukölln.',
  'Ganz ehrlich? Erwachsen. Steht dir.',
  'Ich würd das klauen, wenn es in meinen Rucksack passen würde.',
  'Wer hat dir das geschenkt? Die Person ist ein Keeper.',
  'Darf ich davor ein Foto machen? Für Insta, nicht für mich.',
  'Ich fühl mich gerade underdressed in deinem Flur.',
  'Ab jetzt treffen wir uns nur noch bei dir.',
  'Das schreit „Ich hab mein Leben im Griff“. Hast du nicht, aber egal.',
  'Sieht teurer aus, als es war, oder?',
  'Main-Character-Wand.',
  'Ich hab Fragen. Vor allem eine: wo?',
  'Mutig. Gefällt mir.',
  'Das passt so gut, das kann kein Zufall sein.',
  'Und ich hab immer noch das Poster von der Abifahrt hängen.',
  'Damit ist das hier offiziell kein WG-Zimmer mehr.',
  'Ich sag’s nur einmal: geschmackvoll.',
  'Bester erster Eindruck seit Langem.',
  'Das ist ein Gesprächsthema mit Rahmen.',
  'Wenn du mal ausziehst, krieg ich das.',
  'Okay, wann startest du deinen Interior-Account?',
  'Endlich wohnt hier jemand und nicht nur ein Bett.',
  'Ich nehm meinen Kommentar über deine Couch zurück.',
  'Hast du jetzt eine Kuratorin oder wie?',
  'Das ist so gut, dass ich kurz neidisch bin. Kurz.',
  'Bisschen viel Geschmack für einen Dienstag.',
  'Meine Therapeutin würde sagen: Das ist Selbstfürsorge.',
  'Das Bild hat mehr Ausstrahlung als mein letztes Date.',
  'Ich hab noch nie so viel über eine Wand nachgedacht.',
  'Jetzt fehlt nur noch, dass du Pflanzen am Leben hältst.',
  'Gib mir den Link. Ich mein’s ernst.',
];

export const PRO_STIL: Record<string, string[]> = {
  signaltypografie: [
    'Lesen kann ich’s nicht, fühlen schon.',
    'Endlich eine Wand, die laut ist und trotzdem nicht nervt.',
    'Sieht aus wie das Plakat vom besten Konzert, auf dem ich nie war.',
    'Hier wohnt jemand, der „Kerning“ sagt und es auch meint.',
    'Die Buchstaben haben mehr Selbstbewusstsein als ich.',
    'Klare Ansage an der Wand. Respekt.',
    'Das ist kein Bild, das ist ein Statement mit Nagel.',
    'Wie ein Späti-Schild, nur in schön.',
    'Hab’s dreimal gelesen und find’s jedes Mal besser.',
    'Grafikdesigner würden hier weinen. Vor Freude.',
    'Typo, die man auch nüchtern gut findet.',
    'Das Ding ist lauter als dein Nachbar. Und netter.',
  ],
  'schnitt-und-korn': [
    'Sieht aus wie aus einem Antiquariat in Kreuzberg, nur ohne Staub.',
    'Das hat Textur. Wie gutes Sauerteigbrot.',
    'Analog-Vibes. Fehlt nur noch der Plattenspieler.',
    'Das Korn macht’s. Wie beim Film, wie beim Brot.',
    'Sieht handgemacht aus, und zwar von jemandem, der’s kann.',
    'Da steckt Arbeit drin. Ich seh das. Ich respektier das.',
    'So ein Bild guckt man nach drei Wochen immer noch an.',
    'Man riecht förmlich die Druckerfarbe.',
    'Sieht aus wie aus einem Zine, das nur 50 Leute haben.',
    'Retro, aber nicht Oma. Krass schwierig.',
    'Hat Ecken und Kanten. Wie du.',
    'Ich dachte, das ist älter als ich. Ist es nicht? Krass.',
  ],
  'aperitif-und-absurdes': [
    'Ich versteh’s nicht, und genau deswegen will ich’s.',
    'Sieht aus wie ein Urlaub, den ich mir nicht leisten kann.',
    'Ich krieg Lust auf einen Spritz. Um 11 Uhr morgens.',
    'Das ist das Gegenteil von Montag.',
    'Absurd. Ich liebe es. Nächste Frage.',
    'Das Bild hat definitiv einen Aperol in der Hand.',
    'Sommer, aber für die Wand.',
    'Wer kommt auf so was? Ich will mit der Person essen gehen.',
    'Quatsch auf sehr hohem Niveau.',
    'Ich hab gerade laut gelacht. Wegen eines Bildes.',
    'Endlich Kunst, die nicht so tut, als wär sie ernst.',
    'Sieht aus wie die Karte einer Bar, in die ich sofort will.',
  ],
  'raster-und-rhythmus': [
    'So ordentlich, ich fühl mich sofort aufgeräumt.',
    'Bauhaus hat angerufen, will mit dir abhängen.',
    'Könnt ich stundenlang angucken. Wie einen Bildschirmschoner, nur edel.',
    'Hier ist alles im Raster. Außer dein Leben.',
    'Sieht aus wie Techno, nur leise.',
    'Formen, Farben, fertig. Mehr braucht’s nicht.',
    'So clean, ich trau mich kaum, hier zu atmen.',
    'Geometrie, für die man nicht in Mathe aufpassen musste.',
    'Ich seh da ein Muster. Und ich mag es.',
    'Wie ein Club-Flyer, nur wohnzimmertauglich.',
    'Minimalistisch, aber nicht langweilig. Respekt.',
    'Beruhigt mich mehr als jede Meditations-App.',
  ],
  'pigment-und-papier': [
    'Das ist so weich, ich will mich da reinlegen.',
    'Sieht aus wie Sonntagmorgen ohne Wecker.',
    'Ganz ruhig und trotzdem nicht langweilig. Wie machst du das?',
    'Kunst für Leute, die ihre Pflanzen gießen.',
    'So ein Bild hat man, wenn man angekommen ist.',
    'Farben wie ein guter Filter, nur echt.',
    'Das hat was. Ich weiß nicht was, aber es hat was.',
    'Ich atme gerade automatisch tiefer.',
    'Sieht aus wie ein Gefühl, für das es kein Wort gibt.',
    'Pastell, aber mit Rückgrat.',
    'So schön, ich sag jetzt mal nichts Ironisches.',
    'Galerie-Energie, aber gemütlich.',
  ],
};

/** Zufälliger Spruch, nie zweimal derselbe hintereinander. */
export function zufallsSpruch(stil: string, vorher?: string): string {
  const eigen = PRO_STIL[stil] ?? [];
  for (let i = 0; i < 10; i++) {
    const pool = eigen.length && Math.random() < 0.6 ? eigen : ALLGEMEIN;
    const s = pool[Math.floor(Math.random() * pool.length)];
    if (s !== vorher) return s;
  }
  return ALLGEMEIN[0];
}
