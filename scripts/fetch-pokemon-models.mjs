import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.join(process.cwd(), "public", "models", "characters");
const BASE = "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt";

export const POKEMON_MANIFEST = [
  // 1. Venusaur line
  { file: "venusaur-lv1.glb", src: "regular/1.glb", species: "Bulbasaur" },
  { file: "venusaur-lv2.glb", src: "regular/2.glb", species: "Ivysaur" },
  { file: "venusaur-lv3.glb", src: "regular/3.glb", species: "Venusaur" },
  { file: "venusaur-lv4.glb", src: "mega/3.glb", species: "Mega Venusaur" },
  { file: "venusaur-lv5.glb", src: "gmax/3.glb", species: "Gigantamax Venusaur" },

  // 2. Blastoise line
  { file: "blastoise-lv1.glb", src: "regular/7.glb", species: "Squirtle" },
  { file: "blastoise-lv2.glb", src: "regular/8.glb", species: "Wartortle" },
  { file: "blastoise-lv3.glb", src: "regular/9.glb", species: "Blastoise" },
  { file: "blastoise-lv4.glb", src: "y/9.glb", species: "Mega Blastoise" },
  { file: "blastoise-lv5.glb", src: "gmax/9.glb", species: "Gigantamax Blastoise" },

  // 3. Eevee & Eeveelutions
  { file: "eevee-lv1.glb", src: "regular/133.glb", species: "Eevee" },
  { file: "eevee-lv2.glb", src: "regular/134.glb", species: "Vaporeon" },
  { file: "eevee-lv3.glb", src: "regular/196.glb", species: "Espeon" },
  { file: "eevee-lv4.glb", src: "regular/197.glb", species: "Umbreon" },
  { file: "eevee-lv5.glb", src: "regular/700.glb", species: "Sylveon" },

  // 4. Mewtwo
  { file: "mewtwo-lv1.glb", src: "regular/150.glb", species: "Mewtwo" },
  { file: "mewtwo-lv2.glb", src: "shadow/150.glb", species: "Shadow Mewtwo" },
  { file: "mewtwo-lv3.glb", src: "unique/150.glb", species: "Armored Mewtwo" },
  { file: "mewtwo-lv4.glb", src: "x/150.glb", species: "Mega Mewtwo X" },
  { file: "mewtwo-lv5.glb", src: "y/150.glb", species: "Mega Mewtwo Y" },

  // 5. Greninja line
  { file: "greninja-lv1.glb", src: "regular/656.glb", species: "Froakie" },
  { file: "greninja-lv2.glb", src: "regular/657.glb", species: "Frogadier" },
  { file: "greninja-lv3.glb", src: "regular/658.glb", species: "Greninja" },
  { file: "greninja-lv4.glb", src: "unique/658.glb", species: "Ash-Greninja" },
  { file: "greninja-lv5.glb", src: "mega/658.glb", species: "Mega Greninja" },

  // 6. Gardevoir line
  { file: "gardevoir-lv1.glb", src: "regular/280.glb", species: "Ralts" },
  { file: "gardevoir-lv2.glb", src: "regular/281.glb", species: "Kirlia" },
  { file: "gardevoir-lv3.glb", src: "regular/282.glb", species: "Gardevoir" },
  { file: "gardevoir-lv4.glb", src: "mega/282.glb", species: "Mega Gardevoir" },
  { file: "gardevoir-lv5.glb", src: "megaShiny/282.glb", species: "Shiny Mega Gardevoir" },

  // 7. Blaziken line
  { file: "blaziken-lv1.glb", src: "regular/255.glb", species: "Torchic" },
  { file: "blaziken-lv2.glb", src: "regular/256.glb", species: "Combusken" },
  { file: "blaziken-lv3.glb", src: "regular/257.glb", species: "Blaziken" },
  { file: "blaziken-lv4.glb", src: "mega/257.glb", species: "Mega Blaziken" },
  { file: "blaziken-lv5.glb", src: "megaShiny/257.glb", species: "Shiny Mega Blaziken" },

  // 8. Swampert line
  { file: "swampert-lv1.glb", src: "regular/258.glb", species: "Mudkip" },
  { file: "swampert-lv2.glb", src: "regular/259.glb", species: "Marshtomp" },
  { file: "swampert-lv3.glb", src: "regular/260.glb", species: "Swampert" },
  { file: "swampert-lv4.glb", src: "mega/260.glb", species: "Mega Swampert" },
  { file: "swampert-lv5.glb", src: "megaShiny/260.glb", species: "Shiny Mega Swampert" },

  // 9. Metagross line
  { file: "metagross-lv1.glb", src: "regular/374.glb", species: "Beldum" },
  { file: "metagross-lv2.glb", src: "regular/375.glb", species: "Metang" },
  { file: "metagross-lv3.glb", src: "regular/376.glb", species: "Metagross" },
  { file: "metagross-lv4.glb", src: "shiny/376.glb", species: "Shiny Metagross" },
  { file: "metagross-lv5.glb", src: "mega/376.glb", species: "Mega Metagross" },

  // 10. Ninetales line
  { file: "ninetales-lv1.glb", src: "regular/37.glb", species: "Vulpix" },
  { file: "ninetales-lv2.glb", src: "alolan/37.glb", species: "Alolan Vulpix" },
  { file: "ninetales-lv3.glb", src: "regular/38.glb", species: "Ninetales" },
  { file: "ninetales-lv4.glb", src: "shiny/38.glb", species: "Shiny Ninetales" },
  { file: "ninetales-lv5.glb", src: "alolan/38.glb", species: "Alolan Ninetales" },
];

async function downloadAll() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  let totalBytes = 0;
  for (const entry of POKEMON_MANIFEST) {
    const dest = path.join(OUT_DIR, entry.file);
    const url = `${BASE}/${entry.src}`;
    if (fs.existsSync(dest) && fs.statSync(dest).size > 1024) {
      const buf = fs.readFileSync(dest);
      if (buf.subarray(0, 4).toString("ascii") === "glTF") {
        totalBytes += buf.length;
        const sha = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 10);
        console.log(`[skip] ${entry.file} (${(buf.length / 1024).toFixed(0)}KB, sha:${sha})`);
        continue;
      }
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.subarray(0, 4).toString("ascii") !== "glTF") {
      throw new Error(`Invalid glTF header for ${entry.file}`);
    }
    fs.writeFileSync(dest, buf);
    totalBytes += buf.length;
    const sha = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 10);
    console.log(`[ok]   ${entry.file} (${entry.species}) -> ${(buf.length / 1024).toFixed(0)}KB (sha:${sha})`);
  }
  console.log(`Fetched ${POKEMON_MANIFEST.length} Pokemon GLBs (${(totalBytes / 1024 / 1024).toFixed(2)} MB total)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  downloadAll().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
