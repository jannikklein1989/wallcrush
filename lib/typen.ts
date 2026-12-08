export type Motiv = {
  id: string;
  slug: string;
  titel: string;
  stil: string; // Slug der Stilwelt
  format: string; // Hochformat | Querformat | Quadrat
  alt: string;
  w: number;
  h: number;
};

export type Stilwelt = { slug: string; name: string };
