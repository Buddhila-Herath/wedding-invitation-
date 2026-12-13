// Draws the app icons (home screen, splash, maskable) from one SVG. Run: node scripts/make-icons.mjs
import sharp from "sharp";

const art = (padding) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#302B22"/>
  <g transform="translate(${padding} ${padding}) scale(${(512 - padding * 2) / 512})">
    <circle cx="206" cy="276" r="112" fill="none" stroke="#D4AF37" stroke-width="30"/>
    <circle cx="306" cy="276" r="112" fill="none" stroke="#F2EBD9" stroke-width="30"/>
    <path d="M256 150c-18-34-74-34-74 10 0 34 74 70 74 70s74-36 74-70c0-44-56-44-74-10z" fill="#D4AF37"/>
  </g>
</svg>`;

const out = [
  ["public/icons/icon-192.png", 192, 40],
  ["public/icons/icon-512.png", 512, 40],
  ["public/icons/maskable-512.png", 512, 100], // stays inside the circle Android may crop to
  ["public/icons/apple-touch-icon.png", 180, 40],
  ["public/icons/badge-72.png", 72, 40],
];
for (const [file, size, padding] of out) {
  await sharp(Buffer.from(art(padding))).resize(size, size).png().toFile(file);
  console.log("wrote", file);
}
