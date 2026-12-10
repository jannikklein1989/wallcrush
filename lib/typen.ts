export type Motiv = {
  id: string;
  slug: string;
  titel: string;
  stil: string; // Slug der Stilwelt
  format: string; // Hochformat | Querformat | Quadrat
  alt: string;
  w: number;
  h: number;
  // Nur bei importierten Produkten (Test-Import / später Partner-Feed):
  bildUrl?: string;
  haendler?: string;
  produktUrl?: string;
  preis?: number | null;
};

export type Stilwelt = { slug: string; name: string };
