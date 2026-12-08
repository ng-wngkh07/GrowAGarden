import * as THREE from "three";
import { Tree } from "@dgreenheck/ez-tree";
import type { WeatherState } from "@/lib/xp-engine";
import { loadCachedGltfModel } from "./realisticPlantFactory";
import type { TimeOfDay } from "./timeOfDay";

export type { TimeOfDay };

export function getTerrainHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist <= 6.8) {
    return 0;
  }
  const t = Math.min(1, (dist - 6.8) / 22);
  const smooth = t * t * (3 - 2 * t);
  const hills =
    Math.sin(x * 0.085) * Math.cos(z * 0.085) * 2.2 +
    Math.sin(x * 0.19 + 1.2) * Math.sin(z * 0.16) * 0.85 +
    Math.max(0, (dist - 20) * 0.14);
  return smooth * hills;
}

function isOnStonePathOrPond(x: number, z: number): boolean {
  const dist = Math.hypot(x, z);
  if (dist < 2.25) return true; // Central sanctuary flowerbed
  // Garden pond centered around (7.5, -5.2)
  if (Math.hypot(x - 7.5, z + 5.2) < 3.6) return true;
  // Curved foreground stone walkway from (0, 2.5) toward (1.4, 15)
  if (z >= 2.0 && z <= 16.0) {
    const pathCenterX = Math.sin((z - 2.0) * 0.25) * 1.3;
    if (Math.abs(x - pathCenterX) < 1.35) return true;
  }
  return false;
}

export interface GardenEnvironmentHandle {
  group: THREE.Group;
  updateAtmosphere: (
    timeOfDay: TimeOfDay,
    weather: WeatherState,
    elapsedTime: number,
    dt: number,
    reduceMotion: boolean
  ) => void;
  dispose: () => void;
}

const ATMOSPHERE_PALETTE: Record<
  TimeOfDay,
  {
    zenith: string;
    horizon: string;
    fog: string;
    ambient: string;
    ambientInt: number;
    sunColor: string;
    sunInt: number;
    celestialPos: [number, number, number];
    hemiSky: string;
    hemiGround: string;
    hemiInt: number;
    lanternInt: number;
    starOpacity: number;
  }
> = {
  dawn: {
    zenith: "#5D87B8",
    horizon: "#FAD1B5",
    fog: "#F2D7C6",
    ambient: "#FFE4CE",
    ambientInt: 0.7,
    sunColor: "#FFC68A",
    sunInt: 1.45,
    celestialPos: [22, 11, -18],
    hemiSky: "#F9D0B6",
    hemiGround: "#496942",
    hemiInt: 0.55,
    lanternInt: 0.8,
    starOpacity: 0.15,
  },
  day: {
    zenith: "#4C9BE0",
    horizon: "#D5EEFA",
    fog: "#D5ECF2",
    ambient: "#FFF8EB",
    ambientInt: 0.82,
    sunColor: "#FFF5DB",
    sunInt: 1.85,
    celestialPos: [16, 28, 12],
    hemiSky: "#A6DDFF",
    hemiGround: "#4F7942",
    hemiInt: 0.6,
    lanternInt: 0.0,
    starOpacity: 0.0,
  },
  sunset: {
    zenith: "#48598A",
    horizon: "#F8A978",
    fog: "#E9AF8F",
    ambient: "#FFD2B0",
    ambientInt: 0.65,
    sunColor: "#FF9F5B",
    sunInt: 1.5,
    celestialPos: [-24, 9, -16],
    hemiSky: "#F7A678",
    hemiGround: "#4A4530",
    hemiInt: 0.5,
    lanternInt: 1.7,
    starOpacity: 0.22,
  },
  night: {
    zenith: "#0A1326",
    horizon: "#1C2E52",
    fog: "#152440",
    ambient: "#8AA9DA",
    ambientInt: 0.52,
    sunColor: "#DCE9FF",
    sunInt: 1.05,
    celestialPos: [-12, 24, -22],
    hemiSky: "#5A7EB8",
    hemiGround: "#18281E",
    hemiInt: 0.48,
    lanternInt: 2.8,
    starOpacity: 0.9,
  },
};

export function createGardenEnvironment(scene: THREE.Scene): GardenEnvironmentHandle {
  const group = new THREE.Group();
  scene.add(group);

  // 1. EXPANSIVE SKY DOME SHADER
  const skyUniforms = {
    uZenith: { value: new THREE.Color("#4C9BE0") },
    uHorizon: { value: new THREE.Color("#D5EEFA") },
    uOvercast: { value: 0.0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform float uOvercast;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, pow(h, 0.58));
        vec3 stormCol = mix(vec3(0.24, 0.29, 0.36), vec3(0.38, 0.43, 0.49), 1.0 - h);
        col = mix(col, stormCol, uOvercast);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(92, 24, 16), skyMat);
  group.add(skyDome);

  // 2. SUN & LUMINOUS MOON + STARFIELD
  const sunDiscMat = new THREE.MeshBasicMaterial({ color: "#FFF6D6", fog: false });
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(2.3, 18, 14), sunDiscMat);
  group.add(sunDisc);

  const moonMat = new THREE.MeshBasicMaterial({ color: "#F2F7FF", fog: false });
  const moonDisc = new THREE.Mesh(new THREE.SphereGeometry(2.1, 20, 16), moonMat);
  const moonHalo = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 16, 12),
    new THREE.MeshBasicMaterial({
      color: "#BFD8FF",
      transparent: true,
      opacity: 0.22,
      fog: false,
      depthWrite: false,
    })
  );
  moonDisc.add(moonHalo);
  group.add(moonDisc);

  // Twinkling 3D stars
  const starCount = 320;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * (Math.PI * 0.42);
    const r = 78;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 4;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: "#FFFFFF",
    size: 0.45,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // 3. LIGHTING
  const ambientLight = new THREE.AmbientLight("#FFF8EB", 0.8);
  group.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight("#A6DDFF", "#4F7942", 0.6);
  group.add(hemiLight);

  const sunLight = new THREE.DirectionalLight("#FFF5DB", 1.85);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 75;
  sunLight.shadow.camera.left = -20;
  sunLight.shadow.camera.right = 20;
  sunLight.shadow.camera.top = 20;
  sunLight.shadow.camera.bottom = -20;
  sunLight.shadow.bias = -0.0005;
  group.add(sunLight);

  // 4. FULL-HORIZON ROLLING GARDEN TERRAIN (160x160)
  const terrainGeo = new THREE.PlaneGeometry(160, 160, 96, 96);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const cSoil = new THREE.Color("#5D432E");
  const cMeadow = new THREE.Color("#5A9B50");
  const cLush = new THREE.Color("#447D42");
  const cHill = new THREE.Color("#366939");
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getTerrainHeight(x, z);
    posAttr.setY(i, y);

    const dist = Math.hypot(x, z);
    if (dist < 1.9) {
      tmpColor.copy(cSoil);
    } else if (dist < 12) {
      const n = (Math.sin(x * 0.45) + Math.cos(z * 0.45)) * 0.25 + 0.5;
      tmpColor.copy(cMeadow).lerp(cLush, n);
    } else {
      const hBlend = Math.min(1, Math.max(0, y / 4.5));
      tmpColor.copy(cLush).lerp(cHill, hBlend);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // 5. SANCTUARY DETAILS: Stone Ring Flowerbed, Stepping Stones, Pond, Bench, Lanterns
  const stoneMat = new THREE.MeshStandardMaterial({
    color: "#8D969E",
    roughness: 0.88,
    flatShading: true,
  });

  // Stone border around central hero planting bed
  const ringCount = 18;
  for (let i = 0; i < ringCount; i++) {
    const ang = (i / ringCount) * Math.PI * 2;
    const r = 1.92;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
    stone.position.set(Math.cos(ang) * r, 0.08, Math.sin(ang) * r);
    stone.scale.set(1.2, 0.55, 0.95);
    stone.rotation.y = ang;
    stone.castShadow = true;
    stone.receiveShadow = true;
    group.add(stone);
  }

  // Flagstone garden walkway leading from foreground into clearing
  for (let i = 0; i < 12; i++) {
    const z = 2.4 + i * 1.15;
    const x = Math.sin((z - 2.0) * 0.25) * 1.3 + (i % 2 === 0 ? -0.18 : 0.18);
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.08, 7), stoneMat);
    slab.position.set(x, getTerrainHeight(x, z) + 0.03, z);
    slab.scale.set(1.1, 1, 0.85);
    slab.rotation.y = i * 0.7;
    slab.receiveShadow = true;
    group.add(slab);
  }

  // Tranquil reflective garden pond
  const pondMat = new THREE.MeshStandardMaterial({
    color: "#3F7F99",
    roughness: 0.12,
    metalness: 0.35,
  });
  const pond = new THREE.Mesh(new THREE.CircleGeometry(2.9, 28), pondMat);
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(7.5, 0.03, -5.2);
  pond.receiveShadow = true;
  group.add(pond);

  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const r = 2.95 + (i % 3) * 0.14;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + (i % 2) * 0.15, 0), stoneMat);
    rock.position.set(7.5 + Math.cos(ang) * r, 0.12, -5.2 + Math.sin(ang) * r);
    rock.scale.y = 0.55;
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // Cozy wooden garden bench
  const woodMat = new THREE.MeshStandardMaterial({ color: "#784E32", roughness: 0.85 });
  const bench = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.65), woodMat);
  seat.position.y = 0.52;
  seat.castShadow = true;
  bench.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 0.1), woodMat);
  back.position.set(0, 0.84, -0.26);
  back.rotation.x = -0.15;
  back.castShadow = true;
  bench.add(back);
  for (const lx of [-0.85, 0.85]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.55), woodMat);
    leg.position.set(lx, 0.25, 0);
    leg.castShadow = true;
    bench.add(leg);
  }
  bench.position.set(-4.8, 0, -2.8);
  bench.rotation.y = 0.68;
  group.add(bench);

  // Two garden lanterns with night-glowing point lights
  const lanternLights: THREE.PointLight[] = [];
  const lanternBulbMats: THREE.MeshStandardMaterial[] = [];
  const lanternCoords: Array<[number, number]> = [
    [-2.5, 2.2],
    [4.4, -3.4],
  ];
  for (const [lx, lz] of lanternCoords) {
    const ly = getTerrainHeight(lx, lz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.35, 7), woodMat);
    post.position.set(lx, ly + 0.68, lz);
    post.castShadow = true;
    group.add(post);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 6), stoneMat);
    cap.position.set(lx, ly + 1.48, lz);
    group.add(cap);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: "#FFE7A6",
      emissive: "#FFB636",
      emissiveIntensity: 0.2,
      roughness: 0.3,
    });
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.22, 6), bulbMat);
    bulb.position.set(lx, ly + 1.3, lz);
    group.add(bulb);
    lanternBulbMats.push(bulbMat);

    const pLight = new THREE.PointLight("#FFB94D", 0, 11, 1.7);
    pLight.position.set(lx, ly + 1.35, lz);
    group.add(pLight);
    lanternLights.push(pLight);
  }

  // 6. GPU-INSTANCED SWAYING MEADOW GRASS (1 single draw call!)
  const grassBladeGeo = new THREE.ConeGeometry(0.032, 0.34, 3);
  grassBladeGeo.translate(0, 0.17, 0);
  const grassUniforms = {
    uTime: { value: 0 },
    uWind: { value: 1.0 },
  };
  const grassMat = new THREE.MeshStandardMaterial({
    color: "#5BA84D",
    roughness: 0.88,
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.uniforms.uWind = grassUniforms.uWind;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uWind;\n` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float tip = clamp(position.y / 0.34, 0.0, 1.0);
        float wave = sin(uTime * 2.2 + instWorld.x * 0.7 + instWorld.z * 0.5);
        transformed.x += wave * 0.09 * tip * uWind;
        transformed.z += cos(uTime * 1.7 + instWorld.z * 0.8) * 0.06 * tip * uWind;`
      );
  };

  const grassCount = 2600;
  const grassMesh = new THREE.InstancedMesh(grassBladeGeo, grassMat, grassCount);
  grassMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const bladeColor = new THREE.Color();
  let placed = 0;
  let tries = 0;
  while (placed < grassCount && tries < grassCount * 4) {
    tries += 1;
    const ang = Math.random() * Math.PI * 2;
    const rad = 2.3 + Math.sqrt(Math.random()) * 25;
    const gx = Math.cos(ang) * rad;
    const gz = Math.sin(ang) * rad;
    if (isOnStonePathOrPond(gx, gz)) continue;

    const gy = getTerrainHeight(gx, gz);
    dummy.position.set(gx, gy - 0.03, gz);
    dummy.rotation.set((Math.random() - 0.5) * 0.18, Math.random() * Math.PI * 2, 0);
    const s = 0.7 + Math.random() * 0.85;
    dummy.scale.set(s, s * (0.8 + Math.random() * 0.6), s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(placed, dummy.matrix);

    bladeColor.setHSL(0.28 + (Math.random() - 0.5) * 0.05, 0.44, 0.36 + Math.random() * 0.14);
    grassMesh.setColorAt(placed, bladeColor);
    placed += 1;
  }
  grassMesh.count = placed;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  group.add(grassMesh);

  // 7. DISTANT PERIMETER SCENIC EZ-TREE TREES (low-cost LOD backdrop)
  const backdropTrees: Tree[] = [];
  const perimeterSpots: Array<[number, number, string, number]> = [
    [-19, -15, "Pine Medium", 0x457d47],
    [-12, -23, "Oak Medium", 0x508c46],
    [14, -22, "Pine Large", 0x3d7544],
    [22, -12, "Aspen Medium", 0x629e4c],
    [20, 12, "Oak Small", 0x4f8d48],
    [-21, 9, "Pine Medium", 0x427c48],
    [-8, 22, "Ash Medium", 0x528f4b],
    [12, 21, "Aspen Large", 0x629b4d],
  ];
  for (let i = 0; i < perimeterSpots.length; i++) {
    const [tx, tz, preset, tint] = perimeterSpots[i];
    const t = new Tree();
    t.loadPreset(preset);
    t.options.seed = 4000 + i * 77;
    t.options.branch.levels = 2;
    t.options.leaves.tint = tint;
    t.generate();

    const box = new THREE.Box3().setFromObject(t);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const sc = sz.y > 0.1 ? 6.5 / sz.y : 0.15;
    t.scale.setScalar(sc);
    t.updateMatrixWorld(true);
    const sBox = new THREE.Box3().setFromObject(t);
    const ty = getTerrainHeight(tx, tz);
    t.position.set(tx, ty - sBox.min.y - 0.1, tz);
    t.rotation.y = i * 1.1;
    group.add(t);
    backdropTrees.push(t);
  }

  // 8. POLY HAVEN FERN & CELANDINE GROUNDCOVER ACCENTS (async non-blocking)
  let envDisposed = false;
  Promise.all([
    loadCachedGltfModel("/models/fern_02/fern_02_1k.gltf").catch(() => null),
    loadCachedGltfModel("/models/celandine_01/celandine_01_1k.gltf").catch(() => null),
  ]).then(([fernTpl, celTpl]) => {
    if (envDisposed) return;
    const spots: Array<[number, number, number]> = [
      [5.0, -3.9, 1.9],
      [9.4, -7.2, 2.1],
      [6.2, -7.8, 1.6],
      [-3.8, -3.5, 1.8],
      [2.5, 2.1, 1.5],
      [-2.3, -1.8, 1.6],
    ];
    spots.forEach(([fx, fz, sc], idx) => {
      const tpl = idx % 2 === 0 ? fernTpl : celTpl;
      if (!tpl) return;
      const clone = tpl.clone();
      clone.scale.setScalar(sc);
      clone.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(clone);
      clone.position.set(fx, getTerrainHeight(fx, fz) - b.min.y, fz);
      clone.rotation.y = idx * 1.4;
      group.add(clone);
    });
  });

  // 9. OVERCAST CLOUD DECK (grows darker & thicker when raining)
  const cloudMat = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    roughness: 0.95,
    transparent: true,
    opacity: 0.85,
  });
  const cloudsGroup = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const cCluster = new THREE.Group();
    const puffs: Array<[number, number, number, number]> = [
      [0, 0, 0, 1.6],
      [-1.3, -0.2, 0.2, 1.15],
      [1.4, -0.15, -0.1, 1.2],
      [0.2, 0.55, 0.1, 1.05],
    ];
    for (const [px, py, pz, pr] of puffs) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(pr, 1), cloudMat);
      m.position.set(px, py, pz);
      m.scale.y = 0.62;
      cCluster.add(m);
    }
    const ang = (i / 9) * Math.PI * 2;
    const dist = 16 + (i % 3) * 10;
    cCluster.position.set(Math.cos(ang) * dist, 15 + (i % 3) * 2.5, Math.sin(ang) * dist);
    cloudsGroup.add(cCluster);
  }
  group.add(cloudsGroup);

  // 10. GPU RAIN STREAK SYSTEM (1 single LineSegments draw call!)
  const MAX_RAIN = 2400;
  const rainGeo = new THREE.BufferGeometry();
  const rainPositions = new Float32Array(MAX_RAIN * 2 * 3);
  const rainSeeds = new Float32Array(MAX_RAIN * 2 * 3); // [seed, phase, isTop]

  for (let i = 0; i < MAX_RAIN; i++) {
    const x = (Math.random() - 0.5) * 34;
    const y = Math.random() * 20;
    const z = (Math.random() - 0.5) * 34;
    const seed = Math.random();
    const phase = Math.random() * 20;

    // Bottom vertex
    rainPositions[i * 6 + 0] = x;
    rainPositions[i * 6 + 1] = y;
    rainPositions[i * 6 + 2] = z;
    rainSeeds[i * 6 + 0] = seed;
    rainSeeds[i * 6 + 1] = phase;
    rainSeeds[i * 6 + 2] = 0.0;

    // Top vertex
    rainPositions[i * 6 + 3] = x;
    rainPositions[i * 6 + 4] = y;
    rainPositions[i * 6 + 5] = z;
    rainSeeds[i * 6 + 3] = seed;
    rainSeeds[i * 6 + 4] = phase;
    rainSeeds[i * 6 + 5] = 1.0;
  }
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
  rainGeo.setAttribute("aSeed", new THREE.BufferAttribute(rainSeeds, 3));
  rainGeo.setDrawRange(0, 0);

  const rainUniforms = {
    uTime: { value: 0 },
    uSpeed: { value: 18.0 },
    uLength: { value: 0.55 },
    uSlant: { value: 0.14 },
    uOpacity: { value: 0.0 },
  };
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: rainUniforms,
    vertexShader: `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uLength;
      uniform float uSlant;
      attribute vec3 aSeed;
      varying float vFade;
      void main() {
        float speed = uSpeed * (0.85 + aSeed.x * 0.35);
        float yBase = mod(position.y - uTime * speed + aSeed.y, 20.0);
        vec3 p = vec3(position.x, yBase, position.z);
        p.x += (20.0 - yBase) * uSlant;
        if (aSeed.z > 0.5) {
          p.y += uLength;
          p.x -= uLength * uSlant;
        }
        vFade = smoothstep(0.0, 2.0, yBase) * (1.0 - smoothstep(16.0, 20.0, yBase));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying float vFade;
      void main() {
        gl_FragColor = vec4(0.82, 0.90, 0.98, uOpacity * vFade);
      }
    `,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  group.add(rainLines);

  // 11. FIREFLIES / POLLEN MOTES
  const moteCount = 60;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 20;
    motePos[i * 3 + 1] = Math.random() * 4.5 + 0.4;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 20;
  }
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: "#FFF4AE",
    size: 0.14,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  const fogInstance = new THREE.FogExp2("#D5ECF2", 0.015);
  scene.fog = fogInstance;

  let windClock = 0;

  return {
    group,
    updateAtmosphere(timeOfDay, weather, elapsedTime, dt, reduceMotion) {
      const pal = ATMOSPHERE_PALETTE[timeOfDay];
      const isRaining = weather !== "clear";
      const overcast =
        weather === "clear" ? 0.0 : weather === "drizzle" ? 0.45 : weather === "rain" ? 0.72 : 0.92;
      const windFactor =
        weather === "clear" ? 1.0 : weather === "drizzle" ? 1.2 : weather === "rain" ? 1.65 : 2.45;

      skyUniforms.uZenith.value.set(pal.zenith);
      skyUniforms.uHorizon.value.set(pal.horizon);
      skyUniforms.uOvercast.value = overcast;

      const fogCol = new THREE.Color(pal.fog).lerp(new THREE.Color("#6B7785"), overcast * 0.75);
      fogInstance.color.copy(fogCol);
      fogInstance.density =
        weather === "clear" ? 0.013 : weather === "drizzle" ? 0.019 : weather === "rain" ? 0.025 : 0.032;

      ambientLight.color.set(pal.ambient);
      ambientLight.intensity = pal.ambientInt * (1 - overcast * 0.35);

      hemiLight.color.set(pal.hemiSky);
      hemiLight.groundColor.set(pal.hemiGround);
      hemiLight.intensity = pal.hemiInt * (1 - overcast * 0.3);

      sunLight.color.set(pal.sunColor);
      sunLight.intensity = pal.sunInt * (1 - overcast * 0.72);
      sunLight.position.set(...pal.celestialPos);

      // Sun vs Moon visibility (bright moonlit sky on clear nights!)
      const showMoon = timeOfDay === "night" && !isRaining;
      const showSun = timeOfDay !== "night" && !isRaining;
      sunDisc.visible = showSun;
      sunDisc.position.set(pal.celestialPos[0] * 1.9, pal.celestialPos[1] * 1.7, pal.celestialPos[2] * 1.9);
      moonDisc.visible = showMoon;
      moonDisc.position.set(pal.celestialPos[0] * 1.9, pal.celestialPos[1] * 1.7, pal.celestialPos[2] * 1.9);

      starMat.opacity = isRaining ? 0 : pal.starOpacity;

      // Lanterns glow warmly at dusk/night or during gloomy storms
      const lanternMult = timeOfDay === "night" || timeOfDay === "sunset" || weather === "heavy_rain" ? 1 : 0;
      const activeLanternInt = Math.max(pal.lanternInt, weather === "heavy_rain" ? 1.4 : 0) * lanternMult;
      lanternLights.forEach((l) => {
        l.intensity = activeLanternInt;
      });
      lanternBulbMats.forEach((m) => {
        m.emissiveIntensity = activeLanternInt > 0 ? 1.2 : 0.15;
      });

      // Wet earth sheen when raining
      terrainMat.roughness = isRaining ? 0.62 : 0.92;
      pondMat.roughness = isRaining ? 0.25 : 0.1;

      // Cloud darkening
      const cloudCol = new THREE.Color(timeOfDay === "night" ? "#485C7E" : "#FFFFFF").lerp(
        new THREE.Color("#54606E"),
        overcast * 0.85
      );
      cloudMat.color.copy(cloudCol);
      cloudMat.opacity = 0.78 + overcast * 0.2;

      // Rain draw range & shader uniforms
      const targetDrops =
        weather === "clear"
          ? 0
          : weather === "drizzle"
            ? 450
            : weather === "rain"
              ? 1250
              : MAX_RAIN;
      rainGeo.setDrawRange(0, targetDrops * 2);
      rainUniforms.uTime.value = elapsedTime;
      rainUniforms.uSpeed.value =
        weather === "drizzle" ? 13.0 : weather === "rain" ? 19.0 : 26.0;
      rainUniforms.uLength.value =
        weather === "drizzle" ? 0.35 : weather === "rain" ? 0.6 : 0.92;
      rainUniforms.uSlant.value =
        weather === "drizzle" ? 0.06 : weather === "rain" ? 0.14 : 0.24;
      rainUniforms.uOpacity.value =
        weather === "clear" ? 0 : weather === "drizzle" ? 0.36 : weather === "rain" ? 0.55 : 0.72;

      // Occasional subtle distant lightning flash during heavy storm
      if (weather === "heavy_rain" && !reduceMotion) {
        const flashCycle = Math.sin(elapsedTime * 1.9) * Math.sin(elapsedTime * 5.7);
        if (flashCycle > 0.96) {
          ambientLight.intensity += 0.9;
        }
      }

      if (!reduceMotion) {
        windClock += dt * windFactor;
        grassUniforms.uTime.value = elapsedTime;
        grassUniforms.uWind.value = windFactor;

        for (const bt of backdropTrees) {
          bt.update(windClock);
        }

        cloudsGroup.children.forEach((c, idx) => {
          c.position.x += dt * (0.18 + idx * 0.04) * windFactor;
          if (c.position.x > 34) c.position.x = -34;
        });

        motes.visible = !isRaining;
        if (!isRaining) {
          moteMat.opacity = timeOfDay === "night" ? 0.92 : 0.45;
          moteMat.color.set(timeOfDay === "night" ? "#FFE066" : "#FFF8C9");
          const arr = moteGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < moteCount; i++) {
            arr[i * 3 + 1] += dt * 0.24;
            arr[i * 3] += Math.sin(elapsedTime + i) * dt * 0.1;
            if (arr[i * 3 + 1] > 4.8) arr[i * 3 + 1] = 0.3;
          }
          moteGeo.attributes.position.needsUpdate = true;
        }
      }
    },
    dispose() {
      envDisposed = true;
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };
}
