/**
 * Adressen von Livingcrush. Jede Welt hat ihren eigenen Pfad (livingcrush.de/wand, /wohnen …),
 * damit jede Werbung auf ihren Bereich zeigen kann. livingcrush.de ohne Pfad zeigt „An der Wand“.
 */
export const WAND_PFAD = '/wand/';
export const motivPfad = (slug: string) => `${WAND_PFAD}motiv/${slug}/`;
/** Einstieg in eine Stilwelt, z. B. für ein Video: /wand/signaltypografie/ */
export const stilPfad = (slug: string) => `${WAND_PFAD}${slug}/`;
export const WANDSET_PFAD = `${WAND_PFAD}wandset/`;
export const QUIZ_PFAD = `${WAND_PFAD}quiz/`;

export const WOHNEN_PFAD = '/wohnen/';
/** Startseite mit der Übersicht aller Welten (Canvas). Mit #wall, #living, #outdoor öffnet sie auf der Zone. */
export const START_PFAD = '/';
export const OUTDOOR_PFAD = '/#outdoor';
