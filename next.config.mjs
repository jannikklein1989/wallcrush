/** @type {import('next').NextConfig} */
const nextConfig = {
  // Statischer Export: Die Seite läuft als reine HTML/JS-Dateien (Ordner out/),
  // damit ein späterer Umzug zu Hostinger ohne Umbau möglich bleibt.
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
};
export default nextConfig;
