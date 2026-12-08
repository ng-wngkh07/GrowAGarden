# DESIGN.md — Vườn Mây (Full-Horizon 3D Living Botanical Garden)

- **Subject & Audience:** Personal Vietnamese study-timer & proof-of-learning 3D botanical sanctuary game.
- **3D World & Flora Architecture:**
  - Full-horizon `160×160` rolling meadow terrain (`gardenEnvironment.ts`) with central stone-ring flowerbed, flagstone walkway, reflective garden pond, wooden bench, lanterns, 1,500 GPU-instanced swaying grass blades, and distant perimeter trees.
  - **14 Realistic Species** (`src/lib/plants.ts`): 8 procedural branching trees (`@dgreenheck/ez-tree` presets with textured bark/leaves and built-in GPU leaf wind shader) + 6 photogrammetric CC0 flowers (`public/models/*.gltf` from Poly Haven with height-weighted wind sway shader) + 2 groundcover accents (`fern_02`, `celandine_01`).
- **Automatic Time-of-Day & Streak Weather:**
  - Time of day (`dawn` 5–8h, `day` 8–17h, `sunset` 17–19h, `night` 19–5h) automatically shifts sky dome shader, sun vs luminous 3D full moon + stars, and HUD glass (`data-sky`).
  - Streak weather (`computeStreakWeather`): active streak → `clear` (sunny / bright moonlit night); 1 missed day → `drizzle`; 2–3 missed days → `rain`; 4+ missed days → `heavy_rain` storm (GPU `LineSegments` rain shader + heavier wind sway + overcast fog).
- **HUD & Accessibility:**
  - Perimeter floating frosted-glass HUD (`pointer-events-none` container, `pointer-events-auto` controls), `>= 44×44px` tap targets, `Be Vietnam Pro` / `Lora` / `JetBrains Mono`, WCAG `>= 4.5:1` contrast, `prefers-reduced-motion` suppression, and WebGL fallback.
- **Brand Logo System:**
  - Symbol anatomy: Emerald squircle (`#288B59` → `#0F462B`), sculpted white cloud base, ivory branching stem rising out of the cloud, 3 emerald botanical leaves, radiant Golden Fruit orb (`#FFF7C4` → `#F7BC34` → `#C67B07`), and star-pollen sparkle.
  - Assets: `public/logo.svg` (512×512 master mark), `public/logo-512.png` (512×512 PNG), `public/logo-wordmark.svg` (640×180 horizontal lockup), `src/app/icon.svg` (tab favicon), `src/app/apple-icon.png` (180×180 touch icon), and `src/components/BrandLogo.tsx` (inline HUD emblem).
