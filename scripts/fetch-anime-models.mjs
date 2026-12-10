import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.join(process.cwd(), "public", "models", "characters");
const SRC_DIR = path.join(process.cwd(), "node_modules", ".cache", "character-sources");

/**
 * Verified public GitHub raw GLB assets for all 10 anime characters & 5 evolution stages.
 * Base/source files for composite/variant builds are downloaded into _sources/.
 */
const MODEL_MANIFEST = [
  // =========================================================================
  // 1. Son Goku (Dragon Ball) - 5 distinct forms
  // =========================================================================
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
    url: "https://raw.githubusercontent.com/fchapoulliep/dragondex3d/main/public/models/Goku%20(Super%20Saiyan%204)/Goku%20(Super%20Saiyan%204).glb",
  },
  {
    file: "goku-lv4.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/dragondex3d/main/public/models/Goku%20(Super%20Saiyan%20Blue)/Goku%20(Super%20Saiyan%20Blue).glb",
  },
  {
    file: "goku-lv5.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/dragondex3d/main/public/models/Goku%20(Ultra%20Instinct)/Goku%20(Ultra%20Instinct).glb",
  },

  // =========================================================================
  // 2. Monkey D. Luffy (One Piece) - 5 distinct models
  // =========================================================================
  {
    file: "luffy-lv1.glb",
    url: "https://raw.githubusercontent.com/KalyankumarKonduru/kalyankumar-konduru/main/public/models/monkey_d_luffy.glb",
  },
  {
    file: "luffy-lv2.glb",
    url: "https://raw.githubusercontent.com/ItsVega97/AutoChess/claude/pokemon-autochess-demo-2d3jbs/public/models/strawhat/luffy.glb",
  },
  {
    file: "luffy-lv3.glb",
    url: "https://raw.githubusercontent.com/kevin10261/3D_Portfolio/main/src/assets/3d/luffy.glb",
  },
  {
    file: "luffy-lv4.glb",
    url: "https://raw.githubusercontent.com/Lerniqo/frontend/main/public/models/Luffy.glb",
  },
  {
    file: "_sources/luffy-game-base.glb",
    url: "https://raw.githubusercontent.com/adarsh7979s/jjk-cursed-clash/main/web/assets/luffy_game.glb",
  },

  // =========================================================================
  // 3. Doraemon - 5 distinct models + Anywhere Door prop
  // =========================================================================
  {
    file: "doraemon-lv1.glb",
    url: "https://raw.githubusercontent.com/banqiuxy/myweb/main/assets/models/doraemon.glb",
  },
  {
    file: "doraemon-lv2.glb",
    url: "https://raw.githubusercontent.com/frankfanyiming/frank_worlds/main/worlds/doraemon/web/public/models/actors/doraemon-v11.glb",
  },
  {
    file: "doraemon-lv3.glb",
    url: "https://raw.githubusercontent.com/frankfanyiming/frank_worlds/main/worlds/doraemon/web/public/models/actors/doraemon.glb",
  },
  {
    file: "doraemon-lv4.glb",
    url: "https://raw.githubusercontent.com/Sakidori/quest/main/escape/doraemon.glb",
  },
  {
    file: "doraemon-lv5.glb",
    url: "https://raw.githubusercontent.com/lnanhkhoa/nobita-house-3d/main/public/models/characters/doraemon.glb",
  },
  {
    file: "doraemon-door.glb",
    url: "https://raw.githubusercontent.com/Arjuna-Ragil/dora/main/public/3js/pintuDoraemon.glb",
  },

  // =========================================================================
  // 4. Pikachu (Pokemon-3D-api) - 5 distinct evolution forms
  // =========================================================================
  {
    file: "pikachu-lv1.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/regular/172.glb",
  },
  {
    file: "pikachu-lv2.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/regular/25.glb",
  },
  {
    file: "pikachu-lv3.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/regular/26.glb",
  },
  {
    file: "pikachu-lv4.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/alolan/26.glb",
  },
  {
    file: "pikachu-lv5.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/gmax/25.glb",
  },

  // =========================================================================
  // 5. Charizard (Pokemon-3D-api) - 7 distinct forms (Lv1..Lv4 + 3 Lv5 branches)
  // =========================================================================
  {
    file: "charizard-lv1.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/regular/4.glb",
  },
  {
    file: "charizard-lv2.glb",
    url: "https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/main/models/opt/shiny/4.glb",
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

  // =========================================================================
  // 6. Uzumaki Naruto - 5 distinct forms
  // =========================================================================
  {
    file: "naruto-lv1.glb",
    url: "https://raw.githubusercontent.com/adarsh7979s/jjk-cursed-clash/main/web/assets/naruto_game.glb",
  },
  {
    file: "naruto-lv2.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/narutodex3d/main/public/models/Naruto%20Uzumaki/Naruto%20Uzumaki.glb",
  },
  {
    file: "naruto-lv3.glb",
    url: "https://raw.githubusercontent.com/bharath2408/3d_portfolio/master/src/assets/3d/naruto_sage.glb",
  },
  {
    file: "naruto-lv4.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/narutodex3d/main/public/models/Naruto%20Uzumaki%20(Next%20Generations)/Naruto%20Uzumaki%20(Next%20Generations).glb",
  },
  {
    file: "naruto-lv5.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/narutodex3d/main/public/models/Naruto%20Uzumaki%20(Baryon%20Mode)/Naruto%20Uzumaki%20(Baryon%20Mode).glb",
  },

  // =========================================================================
  // 7. Gojo Satoru - 5 distinct models
  // =========================================================================
  {
    file: "gojo-lv1.glb",
    url: "https://raw.githubusercontent.com/RTF-India/Model/main/young_gojo.glb",
  },
  {
    file: "gojo-lv2.glb",
    url: "https://raw.githubusercontent.com/Rian-Nito/PeleaDeAnimes/main/public/models/fighters/gojo.glb",
  },
  {
    file: "_sources/gojo-angel-base.glb",
    url: "https://raw.githubusercontent.com/AngelZ1305/endless-runner/main/assets/models/gojo_satoru.glb",
  },
  {
    file: "gojo-lv4.glb",
    url: "https://raw.githubusercontent.com/cryptotrade9890-svg/Gojo-model/main/Model_1_HD%20(1).glb",
  },
  {
    file: "_sources/gojo-game-base.glb",
    url: "https://raw.githubusercontent.com/adarsh7979s/jjk-cursed-clash/main/web/assets/gojo_satoru_game.glb",
  },

  // =========================================================================
  // 8. Kamado Tanjiro - 5 distinct models + Nichirin katana
  // =========================================================================
  {
    file: "tanjiro-lv1.glb",
    url: "https://raw.githubusercontent.com/MOOM09/LootLab/main/public/models/collectibles/tanjiro-kamado.glb",
  },
  {
    file: "tanjiro-lv2.glb",
    url: "https://raw.githubusercontent.com/scodez3-14/3D-Demonslayer/main/demon-slayer-3d/assets/models/tanjiro.glb",
  },
  {
    file: "tanjiro-lv3.glb",
    url: "https://raw.githubusercontent.com/Joyeleke/Platformer/main/client/public/models/Tanjiro%20Kamado.glb",
  },
  {
    file: "tanjiro-lv4.glb",
    url: "https://raw.githubusercontent.com/StrangerLooter/isles-of-hexara/main/apps/web/public/models/tanjiro.glb",
  },
  {
    file: "tanjiro-lv5.glb",
    url: "https://raw.githubusercontent.com/terri1982/demonslayer-webar/main/public/assets/characters/tanjiro.glb",
  },

  // =========================================================================
  // 9 & 10. Base assets & weapons for Ichigo (Lv1-5) and Asta (Lv1-5)
  // =========================================================================
  {
    file: "_sources/ichigo-white-base.glb",
    url: "https://raw.githubusercontent.com/fchapoulliep/bleachdex3d/main/public/models/White/White.glb",
  },
  {
    file: "zangetsu-hd.glb",
    url: "https://raw.githubusercontent.com/RizgarOzan/RizgarOzan.github.io/main/assets/weapons/zangetsu-hd.glb",
  },
  {
    file: "_sources/asta-base.glb",
    url: "https://raw.githubusercontent.com/IronRon/AstaHackAndSlash/master/AstaAnim.glb",
  },
  {
    file: "_sources/asta-weapon-base.glb",
    url: "https://raw.githubusercontent.com/IronRon/AstaHackAndSlash/master/AstaAnimWeapon.glb",
  },
  {
    file: "asta-demon-slayer.glb",
    url: "https://raw.githubusercontent.com/IronRon/AstaHackAndSlash/master/Demon_Slayer.glb",
  },
];

async function downloadFile(entry) {
  const dest = entry.file.startsWith("_sources/")
    ? path.join(SRC_DIR, entry.file.slice("_sources/".length))
    : path.join(OUT_DIR, entry.file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (fs.existsSync(dest) && fs.statSync(dest).size > 1024) {
    const buf = fs.readFileSync(dest);
    if (buf.subarray(0, 4).toString("ascii") === "glTF") {
      const sha = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 10);
      console.log(`[skip] ${entry.file} (${(buf.length / 1024 / 1024).toFixed(2)} MB, sha:${sha})`);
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
  const sha = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 10);
  console.log(`[ok]   ${entry.file} -> ${(buf.length / 1024 / 1024).toFixed(2)} MB (sha:${sha})`);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(SRC_DIR, { recursive: true });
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
