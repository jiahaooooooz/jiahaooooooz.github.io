"use strict";

// Offline only, sharp 0.35.5. The original Figma image fills stay outside the site.
const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");
const sharp = require("sharp");
sharp.concurrency(4);

const root = path.resolve(__dirname, "..");
const sources = process.argv[2];
const gallery = process.argv[3] || "graphics";
const fingerprint = data => createHash("sha1").update("blob " + data.length + "\0").update(data).digest("hex").slice(0, 8);
// Apply each Figma frame's crop and matte once. The site always shows the full print.
const collections = {
  graphics: { // 338:3264, 371:3451 through 371:3472
    ratios: [1, 1, 1, 1, 2832/3541, 3/4, 1290/2796, ...Array(7).fill(3/4), 1,
      ...Array(6).fill(16/9), 1528/1080],
    top: 21,
    mattes: { 6: "#ffffff", 20: "#ebebeb" },
    transparent: [15, 18, 19, 21],
    finePrint: [6, 12, 14, 18, 19, 21],
    original: 16
  },
  modeling: { // 372:3537, left to right, not by node ID
    ratios: [3/4, 16/9, 480/353.468, 1, 16/9, 8/5],
    top: 1,
    transparent: [3, 5],
    finePrint: [4, 5, 6]
  },
  drawing: { // Original file numbers stay fixed across both galleries in graphics.js.
    ratios: [1, 9/11, 16/9, 16/9, 16/9, 16/9, 1],
    transparent: [7],
    finePrint: [1, 2, 3]
  }
};

async function build() {
  if (!sources || !Object.hasOwn(collections, gallery)) {
    throw Error("Usage: node scripts/graphics-images.cjs <source folder> [" + Object.keys(collections).join("|") + "]");
  }
  const { ratios, top, mattes, transparent, finePrint, original } = collections[gallery];
  const target = path.join(root, "assets/other", gallery);
  const files = await fs.readdir(sources);
  const versions = [];
  const outputs = new Map();
  for (const [index, ratio] of ratios.entries()) {
    const number = index + 1;
    const id = String(number).padStart(2, "0");
    const file = files.find(name => name.split(".")[0] === id);
    if (!file) throw Error("Missing artwork " + id);
    const input = await fs.readFile(path.join(sources, file));
    const hashes = [];
    function add(name, data) {
      outputs.set(name, data);
      hashes.push(fingerprint(data));
    }
    if (number === original) {
      // The 358 × 201 JPEG is already tiny. Preserve all its original detail.
      if ((await sharp(input).metadata()).format !== "jpeg") throw Error("Review artwork 16");
      add(id + ".jpg", input);
    } else {
      for (const side of [560, 960]) {
        const width = Math.round(side * Math.min(1, ratio));
        const height = Math.round(side * Math.min(1, 1 / ratio));
        const background = mattes?.[number];
        const image = sharp(input);
        if (background) image.flatten({ background }).resize(width, height, { fit: "contain", background });
        else image.resize(width, height, { position: number === top ? "top" : "centre" });
        if (!transparent.includes(number)) image.removeAlpha();
        const prefix = id + "-" + side;
        const quality = finePrint.includes(number) ? 62 : 52;
        add(prefix + ".avif", await image.clone().avif({ quality, effort: 5, chromaSubsampling: "4:4:4" }).toBuffer());
        add(prefix + ".webp", await image.webp({ quality: 78, effort: 6, smartSubsample: true }).toBuffer());
      }
    }
    versions.push("    " + JSON.stringify(hashes));
  }
  const script = path.join(root, "graphics.js");
  const template = await fs.readFile(script, "utf8");
  const declaration = "const " + gallery + "Versions = ";
  const pattern = new RegExp(declaration + "\\[.*?\\];", "s");
  if (!pattern.test(template)) throw Error("Missing " + gallery + " version table");
  const code = template.replace(pattern, declaration + "[\n" + versions.join(",\n") + "\n  ];");
  const index = path.join(root, "index.html");
  const html = await fs.readFile(index, "utf8");
  await fs.mkdir(target, { recursive: true });
  for (const [name, data] of outputs) await fs.writeFile(path.join(target, name), data);
  await fs.writeFile(script, code);
  await fs.writeFile(index, html.replace(/graphics\.js\?v=\w+/g, "graphics.js?v=" + fingerprint(Buffer.from(code))));
  console.log(versions.length + " artworks, " + outputs.size + " files");
}

build().catch(error => { console.error(error); process.exitCode = 1; });
