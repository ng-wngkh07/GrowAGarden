import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.join(process.cwd(), "public", "models", "characters");

/**
 * Verified public GitHub raw GLB assets for all 10 anime characters & evolution stages.
 */
const MODEL_MANIFEST = [
  // Son Goku (Dragon Ball) - 5 forms
  {
    file: "goku-lv1.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/dragondex3d/main/public/models/Goku%20(Super%20Saiyan)/Goku%20(Super%20Saiyan).glb",
  },
  {
    file: "goku-lv2.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/dragondex3d/main/public/models/Goku%20(Super%20Saiyan%203)/Goku%20(Super%20Saiyan%203).glb",
  },
  {
    file: "goku-lv3.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/dragondex3d/main/public/models/Goku%20(Base%20Form)/Goku%20(Base%20Form).glb",
  },
  {
    file: "goku-lv4.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/dragondex3d/main/public/models/Goku%20(Super%20Saiyan%20Blue)/Goku%20(Super%20Saiyan%20Blue).glb",
  },
  {
    file: "goku-lv5.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/dragondex3d/main/public/models/Goku%20(Ultra%20Instinct)/Goku%20(Ultra%20Instinct).glb",
  },

  // Monkey D. Luffy (One Piece)
  {
    file: "luffy.glb",
    url: "https://raw.githubusercontent.com/kevin10261/3D_Portfolio/main/src/assets/3d/luffy.glb",
  },

  // Doraemon
  {
    file: "doraemon.glb",
    url: "https://raw.githubusercontent.com/lnanhkhoa/nobita-house-3d/main/public/models/characters/doraemon.glb",
  },

  // Pikachu (Pokemon-3D-api)
  {
    file: "pikachu-lv1.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/regular/172.glb",
  },
  {
    file: "pikachu-lv2.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/regular/25.glb",
  },
  {
    file: "pikachu-lv4.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/regular/26.glb",
  },
  {
    file: "pikachu-lv5.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/gmax/25.glb",
  },

  // Charizard + Evolutions + Lv5 Branches (Pokemon-3D-api)
  {
    file: "charizard-lv1.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/regular/4.glb",
  },
  {
    file: "charizard-lv3.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/regular/5.glb",
  },
  {
    file: "charizard-lv4.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/regular/6.glb",
  },
  {
    file: "charizard-mega-x.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/x/6.glb",
  },
  {
    file: "charizard-mega-y.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/y/6.glb",
  },
  {
    file: "charizard-gmax.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/gmax/6.glb",
  },

  // Ichigo Kurosaki / Hollow Zangetsu (bleachdex3d)
  {
    file: "ichigo.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/bleachdex3d/main/public/models/White/White.glb",
  },

  // Asta (Black Clover)
  {
    file: "asta.glb",
    url: "https://raw.githubusercontent.com/IronRon/AstaHackAndSlash/master/AstaAnimWeapon.glb",
  },

  // Naruto Uzumaki (narutodex3d)
  {
    file: "naruto-base.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/narutodex3d/main/public/models/Naruto%20Uzumaki%20(Next%20Generations)/Naruto%20Uzumaki%20(Next%20Generations).glb",
  },
  {
    file: "naruto-baryon.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/narutodex3d/main/public/models/Naruto%20Uzumaki%20(Baryon%20Mode)/Naruto%20Uzumaki%20(Baryon%20Mode).glb",
  },

  // Gojo Satoru
  {
    file: "gojo.glb",
    url: "https://raw.githubusercontent.com/cryptotrade9890-svg/Gojo-model/main/Model_1_HD%20(1).glb",
  },

  // Tanjiro Kamado
  {
    file: "tanjiro.glb",
    url: "https://raw.githubusercontent.com/scodez3-14/3D-Demonslayer/main/demon-slayer-3d/assets/models/tanjiro.glb",
  },
];

async function downloadFile(entry) {
  const dest = path.join(OUT_DIR, entry.file);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 1024) {
    const head = fs.readFileSync(dest).subarray(0, 4).toString("ascii");
    if (head === "glTF") {
      console.log(`[skip] ${entry.file} already present (${fs.statSync(dest).size} bytes)`);
      return;
    }
  }

  const res = await fetch(entry.url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${entry.url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 20 || buf.subarray(0, 4).toString("ascii") !== "glTF") {
    throw new Error(`Invalid glTF magic bytes for ${entry.file}`);
  }
  fs.writeFileSync(dest, buf);
  console.log(`[ok]   ${entry.file} -> ${(buf.length / 1024 / 1024).toFixed(2)} MB`);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const entry of MODEL_MANIFEST) {
    await downloadFile(entry);
  }
  let total = 0;
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (f.endsWith(".glb")) {
      total += fs.statSync(path.join(OUT_DIR, f)).size;
    }
  }
  console.log(`Total characters GLB size: ${(total / 1024 / 1024).toFixed(2)} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
