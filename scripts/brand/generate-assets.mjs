#!/usr/bin/env node
/**
 * Generates Hintly's logo files, favicons and app icons from the single
 * source of truth, src/components/brand/logo-geometry.json (traced from the
 * brand board). The UI itself draws the logo inline from the same file
 * (src/components/brand/logo.tsx), so nothing here is needed at runtime.
 *
 * Run by hand after changing the geometry:  node scripts/brand/generate-assets.mjs
 *
 * Uses `sharp`, which Next.js already installs for image optimisation; it is
 * not a project dependency and is never loaded by the app. Outputs are
 * committed, so builds and CI never run this script.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const geometry = JSON.parse(
  readFileSync(join(root, "src/components/brand/logo-geometry.json"), "utf8"),
);
const { colors, symbol, wordmark, lockup } = geometry;

let sharp;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.error("sharp is not installed (it ships with Next.js). Run npm install first.");
  process.exit(1);
}

/** Symbol shapes: capsules (knocked out around the bar) and the bar. */
function symbolShapes({ pill, bar, id }) {
  const pills = symbol.pills
    .map(
      (p) =>
        `<rect x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}" rx="${p.radius}"/>`,
    )
    .join("");
  return (
    `<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="${symbol.width + 40}" height="${symbol.height + 40}">` +
    `<rect x="-20" y="-20" width="${symbol.width + 40}" height="${symbol.height + 40}" fill="#fff"/>` +
    `<path d="${symbol.bar}" fill="#000" stroke="#000" stroke-width="${symbol.knockout * 2}" stroke-linejoin="round"/>` +
    `</mask>` +
    `<g fill="${pill}" mask="url(#${id})">${pills}</g>` +
    `<path d="${symbol.bar}" fill="${bar}"/>`
  );
}

function logoSvg({ pill, bar, word }) {
  const letters = wordmark.paths.map((d) => `<path d="${d}"/>`).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lockup.width} ${lockup.height}" role="img" aria-label="Hintly">` +
    symbolShapes({ pill, bar, id: "k" }) +
    `<g fill="${word}" transform="translate(${wordmark.x} ${wordmark.y})">${letters}</g>` +
    `</svg>\n`
  );
}

function symbolSvg({ pill, bar }) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${symbol.width} ${symbol.height}" role="img" aria-label="Hintly">` +
    symbolShapes({ pill, bar, id: "k" }) +
    `</svg>\n`
  );
}

/**
 * The symbol on a dark tile. `scale` is the symbol's height as a share of the
 * tile; `radius` rounds the tile (0 for full-bleed icons the OS masks).
 */
function tileSvg({ size = 512, scale, radius, background = colors.night }) {
  const h = size * scale;
  const k = h / symbol.height;
  const w = symbol.width * k;
  const x = (size - w) / 2;
  const y = (size - h) / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">` +
    `<rect width="${size}" height="${size}" rx="${radius * size}" fill="${background}"/>` +
    `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(5)})">` +
    symbolShapes({ pill: colors.cream, bar: colors.amber, id: "k" }) +
    `</g></svg>\n`
  );
}

const png = (svg, size) =>
  sharp(Buffer.from(svg), { density: 384 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();

/** ICO container holding PNG images (supported by every current browser). */
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, e);
    header.writeUInt8(size >= 256 ? 0 : size, e + 1);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.data)]);
}

function write(path, data) {
  const full = join(root, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, data);
  console.log("wrote", path);
}

// Logo files for use outside the app (press, email, docs).
write(
  "public/brand/hintly-logo.svg",
  logoSvg({ pill: colors.cream, bar: colors.amber, word: colors.cream }),
);
write(
  "public/brand/hintly-logo-light.svg",
  logoSvg({ pill: colors.ink, bar: colors.amber, word: colors.ink }),
);
write(
  "public/brand/hintly-logo-mono.svg",
  logoSvg({ pill: colors.cream, bar: colors.cream, word: colors.cream }),
);
write(
  "public/brand/hintly-logo-mono-dark.svg",
  logoSvg({ pill: colors.ink, bar: colors.ink, word: colors.ink }),
);
write("public/brand/hintly-symbol.svg", symbolSvg({ pill: colors.cream, bar: colors.amber }));
write("public/brand/hintly-symbol-light.svg", symbolSvg({ pill: colors.ink, bar: colors.amber }));

// Browser favicon: a rounded dark tile reads on light and dark tab strips.
const favicon = tileSvg({ scale: 0.66, radius: 0.22 });
write("src/app/icon.svg", favicon);
write(
  "src/app/favicon.ico",
  ico(
    await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(favicon, size) }))),
  ),
);

// Apple touch icon: full bleed, iOS rounds the corners itself.
write("src/app/apple-icon.png", await png(tileSvg({ scale: 0.6, radius: 0 }), 180));

// Web app manifest icons. "any": rounded tile. "maskable": full bleed with the
// symbol inside the central 80% safe zone, so any launcher mask keeps it whole.
const anyIcon = tileSvg({ scale: 0.6, radius: 0.22 });
const maskable = tileSvg({ scale: 0.5, radius: 0 });
for (const size of [192, 512]) {
  write(`public/icons/icon-${size}.png`, await png(anyIcon, size));
  write(`public/icons/maskable-${size}.png`, await png(maskable, size));
}
