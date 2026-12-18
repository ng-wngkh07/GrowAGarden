import * as THREE from "three";
import { Tree } from "@dgreenheck/ez-tree";
import type { WeatherState } from "@/lib/xp-engine";
import { loadCachedGltfModel } from "./realisticPlantFactory";
import type { TimeOfDay } from "./timeOfDay";
import type { GpuRenderSettings } from "./gpuProfile";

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
  if (dist < 2.25) return true;
  if (Math.hypot(x - 7.5, z + 5.2) < 3.6) return true;
  if (z >= 2.0 && z <= 16.0) {
    const pathCenterX = Math.sin((z - 2.0) * 0.25) * 1.3;
    if (Math.abs(x - pathCenterX) < 1.35) return true;
  }
  return false;
}

function createMoonSurfaceTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(110, 95, 16, 128, 128, 128);
  grad.addColorStop(0, "#FFFFFF");
  grad.addColorStop(0.65, "#E8EFFB");
  grad.addColorStop(1, "#BACAE6");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const craters = [
    [82, 88, 22],
    [154, 76, 16],
    [136, 148, 28],
    [78, 166, 14],
    [186, 134, 18],
    [112, 54, 10],
    [170, 178, 12],
  ];
  for (const [cx, cy, r] of craters) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(128, 148, 180, 0.26)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBranchingLightningBolt(): THREE.Group {
  const bolt = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: "#E0F2FE",
    transparent: true,
    opacity: 0.96,
  });

  const start = new THREE.Vector3((Math.random() - 0.5) * 18, 17, -6 + (Math.random() - 0.5) * 14);
  let cur = start.clone();
  const segments = 9;
  for (let i = 0; i < segments; i++) {
    const next = cur.clone().add(
      new THREE.Vector3((Math.random() - 0.5) * 1.9, -1.75 - Math.random() * 0.4, (Math.random() - 0.5) * 1.9)
    );
    const dir = next.clone().sub(cur);
    const len = dir.length();
    const segMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055 * (1 - i / 12), 0.08 * (1 - i / 12), len, 5),
      mat
    );
    segMesh.position.copy(cur).addScaledVector(dir, 0.5);
    segMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    bolt.add(segMesh);

    if (i > 1 && i < 7 && Math.random() > 0.45) {
      const branchEnd = next.clone().add(
        new THREE.Vector3((Math.random() - 0.5) * 3.4, -2.1, (Math.random() - 0.5) * 3.4)
      );
      const bDir = branchEnd.clone().sub(next);
      const bMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.04, bDir.length(), 4),
        mat
      );
      bMesh.position.copy(next).addScaledVector(bDir, 0.5);
      bMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bDir.normalize());
      bolt.add(bMesh);
    }

    cur = next;
  }

  return bolt;
}

export interface GardenEnvironmentHandle {
  group: THREE.Group;
  setBiome: (biomeId: string) => void;
  updateAtmosphere: (
    timeOfDay: TimeOfDay,
    weather: WeatherState,
    elapsedTime: number,
    dt: number,
    reduceMotion: boolean,
    characterVisible?: boolean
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
    ambientInt: 0.72,
    sunColor: "#FFC68A",
    sunInt: 1.5,
    celestialPos: [22, 12, -18],
    hemiSky: "#F9D0B6",
    hemiGround: "#496942",
    hemiInt: 0.55,
    lanternInt: 0.85,
    starOpacity: 0.16,
  },
  day: {
    zenith: "#4C9BE0",
    horizon: "#D5EEFA",
    fog: "#D5ECF2",
    ambient: "#FFF8EB",
    ambientInt: 0.84,
    sunColor: "#FFF5DB",
    sunInt: 1.9,
    celestialPos: [16, 26, -14],
    hemiSky: "#A6DDFF",
    hemiGround: "#4F7942",
    hemiInt: 0.62,
    lanternInt: 0.0,
    starOpacity: 0.0,
  },
  sunset: {
    zenith: "#48598A",
    horizon: "#F8A978",
    fog: "#E9AF8F",
    ambient: "#FFD2B0",
    ambientInt: 0.66,
    sunColor: "#FF9F5B",
    sunInt: 1.55,
    celestialPos: [-22, 10, -18],
    hemiSky: "#F7A678",
    hemiGround: "#4A4530",
    hemiInt: 0.52,
    lanternInt: 1.8,
    starOpacity: 0.24,
  },
  night: {
    zenith: "#091224",
    horizon: "#1C2E52",
    fog: "#152440",
    ambient: "#8AA9DA",
    ambientInt: 0.55,
    sunColor: "#DCE9FF",
    sunInt: 1.15,
    celestialPos: [-12, 22, -22],
    hemiSky: "#5A7EB8",
    hemiGround: "#18281E",
    hemiInt: 0.5,
    lanternInt: 2.9,
    starOpacity: 0.95,
  },
};

export function createGardenEnvironment(
  scene: THREE.Scene,
  gpuSettings?: Partial<GpuRenderSettings>
): GardenEnvironmentHandle {
  const shadowSize = gpuSettings?.shadowMapSize ?? 2048;
  const grassTargetCount = gpuSettings?.grassCount ?? 2600;
  const maxRain = gpuSettings?.rainMaxDrops ?? 2400;
  const cloudCount = gpuSettings?.cloudCount ?? 12;
  const waterSegments = gpuSettings?.waterDetail ?? 32;

  const group = new THREE.Group();
  scene.add(group);

  // 1. EXPANSIVE SKY DOME SHADER
  const skyUniforms = {
    uZenith: { value: new THREE.Color("#4C9BE0") },
    uHorizon: { value: new THREE.Color("#D5EEFA") },
    uOvercast: { value: 0.0 },
    uLightningFlash: { value: 0.0 },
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
      uniform float uLightningFlash;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, pow(h, 0.58));
        vec3 stormCol = mix(vec3(0.14, 0.17, 0.23), vec3(0.26, 0.30, 0.37), 1.0 - h);
        col = mix(col, stormCol, uOvercast);
        col += vec3(0.55, 0.68, 0.90) * uLightningFlash;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(95, 28, 18), skyMat);
  group.add(skyDome);

  // 2. VOLUMETRIC 3D SUN & LUMINOUS CRATERED MOON + STARFIELD
  const sunGroup = new THREE.Group();
  const sunCoreMat = new THREE.MeshBasicMaterial({ color: "#FFF8DC", fog: false });
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 16), sunCoreMat);
  const sunInnerGlow = new THREE.Mesh(
    new THREE.SphereGeometry(3.6, 18, 14),
    new THREE.MeshBasicMaterial({
      color: "#FDE047",
      transparent: true,
      opacity: 0.35,
      fog: false,
      depthWrite: false,
    })
  );
  const sunOuterGlow = new THREE.Mesh(
    new THREE.SphereGeometry(5.6, 18, 14),
    new THREE.MeshBasicMaterial({
      color: "#FDBA74",
      transparent: true,
      opacity: 0.14,
      fog: false,
      depthWrite: false,
    })
  );
  sunGroup.add(sunCore, sunInnerGlow, sunOuterGlow);
  group.add(sunGroup);

  const moonGroup = new THREE.Group();
  const moonTex = createMoonSurfaceTexture();
  const moonMat = new THREE.MeshBasicMaterial({
    color: "#F5F8FF",
    map: moonTex ?? undefined,
    fog: false,
  });
  const moonDisc = new THREE.Mesh(new THREE.SphereGeometry(2.35, 24, 18), moonMat);
  const moonHalo = new THREE.Mesh(
    new THREE.SphereGeometry(4.0, 18, 14),
    new THREE.MeshBasicMaterial({
      color: "#BFDBFE",
      transparent: true,
      opacity: 0.28,
      fog: false,
      depthWrite: false,
    })
  );
  const moonOuterHalo = new THREE.Mesh(
    new THREE.SphereGeometry(6.2, 16, 12),
    new THREE.MeshBasicMaterial({
      color: "#93C5FD",
      transparent: true,
      opacity: 0.1,
      fog: false,
      depthWrite: false,
    })
  );
  moonGroup.add(moonDisc, moonHalo, moonOuterHalo);
  group.add(moonGroup);

  // Twinkling 3D stars
  const starCount = 420;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * (Math.PI * 0.44);
    const r = 80;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 4;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: "#FFFFFF",
    size: 0.48,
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
  sunLight.shadow.mapSize.width = shadowSize;
  sunLight.shadow.mapSize.height = shadowSize;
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

  // 5. SANCTUARY DETAILS: Stone Ring Pedestal, Stepping Stones, Pond, Bench, Lanterns
  const stoneMat = new THREE.MeshStandardMaterial({
    color: "#8D969E",
    roughness: 0.88,
    flatShading: true,
  });

  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    const r = 1.92;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
    stone.position.set(Math.cos(ang) * r, 0.08, Math.sin(ang) * r);
    stone.scale.set(1.2, 0.55, 0.95);
    stone.rotation.y = ang;
    stone.castShadow = true;
    stone.receiveShadow = true;
    group.add(stone);
  }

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

  const pondMat = new THREE.MeshStandardMaterial({
    color: "#3F7F99",
    roughness: 0.12,
    metalness: 0.35,
  });
  const pond = new THREE.Mesh(new THREE.CircleGeometry(2.9, waterSegments), pondMat);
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

  // 6. GPU-INSTANCED SWAYING MEADOW GRASS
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

  const grassMesh = new THREE.InstancedMesh(grassBladeGeo, grassMat, grassTargetCount);
  grassMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const bladeColor = new THREE.Color();
  let placed = 0;
  let tries = 0;
  while (placed < grassTargetCount && tries < grassTargetCount * 4) {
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

  // 7. DISTANT PERIMETER SCENIC EZ-TREE TREES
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

  // 8. POLY HAVEN GROUNDCOVER ACCENTS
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

  // 9. VOLUMETRIC CLOUD DECK WITH STORM ROLL-IN TRANSITION
  const cloudMat = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    roughness: 0.95,
    transparent: true,
    opacity: 0.86,
  });
  const cloudsGroup = new THREE.Group();
  const cloudConfigs: Array<{
    cluster: THREE.Group;
    baseDist: number;
    angle: number;
    baseY: number;
  }> = [];

  for (let i = 0; i < cloudCount; i++) {
    const cCluster = new THREE.Group();
    const puffs: Array<[number, number, number, number]> = [
      [0, 0, 0, 1.85],
      [-1.4, -0.2, 0.2, 1.3],
      [1.5, -0.15, -0.1, 1.35],
      [0.2, 0.65, 0.1, 1.15],
    ];
    for (const [px, py, pz, pr] of puffs) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(pr, 2), cloudMat);
      m.position.set(px, py, pz);
      m.scale.y = 0.58;
      cCluster.add(m);
    }
    const ang = (i / cloudCount) * Math.PI * 2;
    const baseDist = 18 + (i % 3) * 10;
    const baseY = 14.5 + (i % 3) * 2.2;
    cCluster.position.set(Math.cos(ang) * baseDist, baseY, Math.sin(ang) * baseDist);
    cloudsGroup.add(cCluster);
    cloudConfigs.push({ cluster: cCluster, baseDist, angle: ang, baseY });
  }
  group.add(cloudsGroup);

  // 10. GPU RAIN STREAK SYSTEM + 3D BRANCHING LIGHTNING
  const rainGeo = new THREE.BufferGeometry();
  const rainPositions = new Float32Array(maxRain * 2 * 3);
  const rainSeeds = new Float32Array(maxRain * 2 * 3);

  for (let i = 0; i < maxRain; i++) {
    const x = (Math.random() - 0.5) * 36;
    const y = Math.random() * 20;
    const z = (Math.random() - 0.5) * 36;
    const seed = Math.random();
    const phase = Math.random() * 20;

    rainPositions[i * 6 + 0] = x;
    rainPositions[i * 6 + 1] = y;
    rainPositions[i * 6 + 2] = z;
    rainSeeds[i * 6 + 0] = seed;
    rainSeeds[i * 6 + 1] = phase;
    rainSeeds[i * 6 + 2] = 0.0;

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

  const lightningLight = new THREE.PointLight("#E0F2FE", 0, 90, 1.2);
  lightningLight.position.set(0, 16, -6);
  group.add(lightningLight);
  let activeLightningBolt: THREE.Group | null = null;
  let lightningTimer = 0;
  let nextLightningDelay = 2.8;

  // 11. FIREFLIES / POLLEN MOTES
  const moteCount = 72;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 22;
    motePos[i * 3 + 1] = Math.random() * 4.5 + 0.4;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 22;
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

  // 12. BIOME-SPECIFIC 3D WORLD PROPS
  const biomePropsGroup = new THREE.Group();
  group.add(biomePropsGroup);
  let currentBiomeId = "";
  let biomeUpdateHook: ((elapsed: number, dt: number) => void) | null = null;

  function clearBiomeProps() {
    biomeUpdateHook = null;
    while (biomePropsGroup.children.length > 0) {
      const child = biomePropsGroup.children[0];
      biomePropsGroup.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
  }

  function recolorTerrain(cSoilHex: string, cMeadowHex: string, cLushHex: string, cHillHex: string) {
    const colAttr = terrainGeo.attributes.color as THREE.BufferAttribute;
    const sC = new THREE.Color(cSoilHex);
    const mC = new THREE.Color(cMeadowHex);
    const lC = new THREE.Color(cLushHex);
    const hC = new THREE.Color(cHillHex);
    const cTmp = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const y = posAttr.getY(i);
      const dist = Math.hypot(x, z);
      if (dist < 1.9) {
        cTmp.copy(sC);
      } else if (dist < 12) {
        const n = (Math.sin(x * 0.45) + Math.cos(z * 0.45)) * 0.25 + 0.5;
        cTmp.copy(mC).lerp(lC, n);
      } else {
        const hBlend = Math.min(1, Math.max(0, y / 4.5));
        cTmp.copy(lC).lerp(hC, hBlend);
      }
      colAttr.setXYZ(i, cTmp.r, cTmp.g, cTmp.b);
    }
    colAttr.needsUpdate = true;
  }

  function applyBiome(biomeId: string) {
    if (currentBiomeId === biomeId) return;
    currentBiomeId = biomeId;
    clearBiomeProps();

    // Reset base materials
    terrainMat.color.set("#FFFFFF");
    pondMat.color.set("#3F7F99");
    grassMat.color.set("#5BA84D");
    recolorTerrain("#5D432E", "#5A9B50", "#447D42", "#366939");

    if (biomeId === "sakura-shrine") {
      terrainMat.color.set("#FFFFFF");
      recolorTerrain("#6E4F4B", "#6AA85E", "#568B4F", "#477544");
      grassMat.color.set("#77B07C");
      pondMat.color.set("#5A93AE");

      // 3D Torii Gate
      const torii = new THREE.Group();
      const redMat = new THREE.MeshStandardMaterial({ color: "#D93848", roughness: 0.55 });
      const blackMat = new THREE.MeshStandardMaterial({ color: "#1F2937", roughness: 0.7 });
      for (const px of [-1.8, 1.8]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.2, 12), redMat);
        pillar.position.set(px, 2.1, 0);
        pillar.castShadow = true;
        torii.add(pillar);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.35, 12), blackMat);
        base.position.set(px, 0.17, 0);
        torii.add(base);
      }
      const nuki = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 0.24), redMat);
      nuki.position.set(0, 3.25, 0);
      nuki.castShadow = true;
      torii.add(nuki);
      const kasagi = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.28, 0.38), blackMat);
      kasagi.position.set(0, 4.15, 0);
      kasagi.castShadow = true;
      torii.add(kasagi);
      torii.position.set(-5.8, getTerrainHeight(-5.8, -6.5), -6.5);
      torii.rotation.y = 0.65;
      biomePropsGroup.add(torii);

      // 3D Floating Sakura Petals
      const petalCount = 180;
      const pGeo = new THREE.BufferGeometry();
      const pArr = new Float32Array(petalCount * 3);
      for (let i = 0; i < petalCount; i++) {
        pArr[i * 3] = (Math.random() - 0.5) * 26;
        pArr[i * 3 + 1] = 0.5 + Math.random() * 10;
        pArr[i * 3 + 2] = (Math.random() - 0.5) * 26;
      }
      pGeo.setAttribute("position", new THREE.BufferAttribute(pArr, 3));
      const pMat = new THREE.PointsMaterial({
        color: "#F9A8D4",
        size: 0.18,
        transparent: true,
        opacity: 0.9,
      });
      const petals = new THREE.Points(pGeo, pMat);
      biomePropsGroup.add(petals);
      biomeUpdateHook = (elapsed, dt) => {
        const arr = pGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < petalCount; i++) {
          arr[i * 3 + 1] -= dt * 0.85;
          arr[i * 3] += Math.sin(elapsed * 1.4 + i) * dt * 0.45;
          if (arr[i * 3 + 1] < 0.1) arr[i * 3 + 1] = 10;
        }
        pGeo.attributes.position.needsUpdate = true;
      };
    } else if (biomeId === "sky-island") {
      recolorTerrain("#64748B", "#64B379", "#4D9468", "#3F7C5D");
      grassMat.color.set("#4FB585");
      pondMat.color.set("#38BDF8");

      const runeRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.35, 0.055, 10, 48),
        new THREE.MeshBasicMaterial({ color: "#38BDF8", transparent: true, opacity: 0.78 })
      );
      runeRing.rotation.x = Math.PI / 2;
      runeRing.position.y = 0.08;
      biomePropsGroup.add(runeRing);

      const islands: THREE.Group[] = [];
      const islandMat = new THREE.MeshStandardMaterial({ color: "#78716C", flatShading: true });
      const topMat = new THREE.MeshStandardMaterial({ color: "#4ADE80", flatShading: true });
      for (let i = 0; i < 5; i++) {
        const isl = new THREE.Group();
        const rock = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.2, 6), islandMat);
        rock.rotation.x = Math.PI;
        rock.position.y = -1.1;
        isl.add(rock);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.5, 0.35, 6), topMat);
        isl.add(cap);
        const ang = (i / 5) * Math.PI * 2;
        isl.position.set(Math.cos(ang) * 14, 4.5 + (i % 2) * 1.8, Math.sin(ang) * 14);
        biomePropsGroup.add(isl);
        islands.push(isl);
      }
      biomeUpdateHook = (elapsed) => {
        runeRing.rotation.z = elapsed * 0.35;
        islands.forEach((isl, idx) => {
          isl.position.y = 4.5 + (idx % 2) * 1.8 + Math.sin(elapsed * 1.1 + idx) * 0.4;
          isl.rotation.y = elapsed * 0.12;
        });
      };
    } else if (biomeId === "aurora-snow") {
      terrainMat.color.set("#FFFFFF");
      recolorTerrain("#8FA4B8", "#E6F2FD", "#D1E5F8", "#B6D2F0");
      grassMat.color.set("#BAE6FD");
      pondMat.color.set("#A5F3FC");

      const crystalMat = new THREE.MeshPhysicalMaterial({
        color: "#67E8F9",
        emissive: "#06B6D4",
        emissiveIntensity: 0.45,
        roughness: 0.15,
        metalness: 0.2,
      });
      const crystalSpots: Array<[number, number, number]> = [
        [-5.2, -5.0, 1.6],
        [-4.5, -5.6, 1.1],
        [6.4, 5.4, 1.5],
        [-7.5, 4.2, 1.8],
      ];
      for (const [cx, cz, ch] of crystalSpots) {
        const cr = new THREE.Mesh(new THREE.ConeGeometry(0.32, ch, 5), crystalMat);
        cr.position.set(cx, getTerrainHeight(cx, cz) + ch * 0.45, cz);
        cr.rotation.z = (Math.random() - 0.5) * 0.25;
        cr.castShadow = true;
        biomePropsGroup.add(cr);
      }

      // 3D Aurora Borealis Sky Ribbon
      const auroraUniforms = { uTime: { value: 0 } };
      const auroraMat = new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: auroraUniforms,
        vertexShader: `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            p.z += sin(p.x * 0.18 + uTime * 0.9) * 2.2;
            p.y += cos(p.x * 0.12 + uTime * 0.6) * 1.1;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: `
          varying vec2 vUv;
          void main() {
            float fade = sin(vUv.y * 3.14159) * sin(vUv.x * 3.14159);
            vec3 col = mix(vec3(0.1, 0.95, 0.65), vec3(0.45, 0.35, 0.95), vUv.y);
            gl_FragColor = vec4(col, fade * 0.45);
          }
        `,
      });
      const aurora = new THREE.Mesh(new THREE.PlaneGeometry(54, 12, 32, 8), auroraMat);
      aurora.position.set(0, 20, -28);
      biomePropsGroup.add(aurora);
      biomeUpdateHook = (elapsed) => {
        auroraUniforms.uTime.value = elapsed;
      };
    } else if (biomeId === "sunset-canyon") {
      terrainMat.color.set("#FFFFFF");
      recolorTerrain("#7C3A1D", "#D9824C", "#B85A2F", "#92401E");
      grassMat.color.set("#D97706");
      pondMat.color.set("#0EA5E9");

      const cliffMat = new THREE.MeshStandardMaterial({
        color: "#B45309",
        roughness: 0.9,
        flatShading: true,
      });
      const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4, 1), cliffMat);
      cliff.scale.set(1.4, 1.6, 1.1);
      cliff.position.set(9.8, 2.2, -7.8);
      cliff.castShadow = true;
      cliff.receiveShadow = true;
      biomePropsGroup.add(cliff);

      const waterfallUniforms = { uTime: { value: 0 } };
      const wfMat = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: waterfallUniforms,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            float streak = sin(vUv.x * 24.0) * 0.15 + sin((vUv.y + uTime * 1.9) * 18.0) * 0.25;
            vec3 col = mix(vec3(0.22, 0.68, 0.95), vec3(0.85, 0.96, 1.0), clamp(0.4 + streak, 0.0, 1.0));
            gl_FragColor = vec4(col, 0.82);
          }
        `,
      });
      const waterfall = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 4.2, 8, 12), wfMat);
      waterfall.position.set(8.6, 2.0, -6.2);
      waterfall.rotation.y = -0.6;
      biomePropsGroup.add(waterfall);
      biomeUpdateHook = (elapsed) => {
        waterfallUniforms.uTime.value = elapsed;
      };
    }
  }

  applyBiome("cloud-meadow");

  const fogInstance = new THREE.FogExp2("#D5ECF2", 0.015);
  scene.fog = fogInstance;

  let windClock = 0;
  let stormProgress = 0;

  return {
    group,
    setBiome(biomeId: string) {
      applyBiome(biomeId);
    },
    updateAtmosphere(timeOfDay, weather, elapsedTime, dt, reduceMotion, characterVisible = false) {
      motes.visible = !characterVisible && !reduceMotion && stormProgress < 0.35;
      const pal = ATMOSPHERE_PALETTE[timeOfDay];
      const isRaining = weather !== "clear";
      const targetStorm =
        weather === "clear" ? 0.0 : weather === "drizzle" ? 0.52 : weather === "rain" ? 0.8 : 1.0;

      // Smoothly roll storm clouds in when user lost streak / returns to rain
      const transitionSpeed = reduceMotion ? 1.0 : Math.min(1, dt * 0.45);
      stormProgress += (targetStorm - stormProgress) * transitionSpeed;

      const overcast = stormProgress * 0.94;
      const windFactor = 1.0 + stormProgress * 1.65;

      // 3D Branching Lightning on heavy storm
      let lightningFlash = 0;
      if (weather === "heavy_rain" && !reduceMotion) {
        lightningTimer += dt;
        if (lightningTimer >= nextLightningDelay) {
          lightningTimer = 0;
          nextLightningDelay = 2.6 + Math.random() * 4.2;
          if (activeLightningBolt) {
            group.remove(activeLightningBolt);
            activeLightningBolt = null;
          }
          activeLightningBolt = buildBranchingLightningBolt();
          group.add(activeLightningBolt);
        }

        if (lightningTimer < 0.28) {
          lightningFlash = lightningTimer < 0.1 ? 1.0 : 0.45;
        } else if (activeLightningBolt) {
          group.remove(activeLightningBolt);
          activeLightningBolt.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              o.geometry.dispose();
              (o.material as THREE.Material).dispose();
            }
          });
          activeLightningBolt = null;
        }
      } else if (activeLightningBolt) {
        group.remove(activeLightningBolt);
        activeLightningBolt = null;
      }

      lightningLight.intensity = lightningFlash * 6.5;
      skyUniforms.uLightningFlash.value = lightningFlash * 0.85;
      skyUniforms.uZenith.value.set(pal.zenith);
      skyUniforms.uHorizon.value.set(pal.horizon);
      skyUniforms.uOvercast.value = overcast;

      const fogCol = new THREE.Color(pal.fog).lerp(new THREE.Color("#4A5568"), overcast * 0.78);
      fogInstance.color.copy(fogCol);
      fogInstance.density = 0.012 + stormProgress * 0.022;

      ambientLight.color.set(pal.ambient);
      ambientLight.intensity = pal.ambientInt * (1 - overcast * 0.35) + lightningFlash * 0.8;

      hemiLight.color.set(pal.hemiSky);
      hemiLight.groundColor.set(pal.hemiGround);
      hemiLight.intensity = pal.hemiInt * (1 - overcast * 0.32);

      sunLight.color.set(pal.sunColor);
      sunLight.intensity = pal.sunInt * (1 - overcast * 0.68);
      sunLight.position.set(...pal.celestialPos);

      // Sun & Bright Moon visibility (always visible in clear/drizzle, softly veiled under heavy storm clouds)
      const celestialPos = new THREE.Vector3(
        pal.celestialPos[0] * 1.9,
        pal.celestialPos[1] * 1.7,
        pal.celestialPos[2] * 1.9
      );
      sunGroup.visible = timeOfDay !== "night" && stormProgress < 0.75;
      sunGroup.position.copy(celestialPos);
      moonGroup.visible = timeOfDay === "night" && stormProgress < 0.78;
      moonGroup.position.copy(celestialPos);

      starMat.opacity = Math.max(0, pal.starOpacity * (1 - stormProgress * 1.15));

      const lanternMult =
        timeOfDay === "night" || timeOfDay === "sunset" || stormProgress > 0.65 ? 1 : 0;
      const activeLanternInt = Math.max(pal.lanternInt, stormProgress * 1.8) * lanternMult;
      lanternLights.forEach((l) => {
        l.intensity = activeLanternInt;
      });
      lanternBulbMats.forEach((m) => {
        m.emissiveIntensity = activeLanternInt > 0 ? 1.25 : 0.15;
      });

      terrainMat.roughness = isRaining ? 0.56 : 0.92;
      pondMat.roughness = isRaining ? 0.25 : 0.1;

      // Darken and expand clouds inward over the clearing during storm roll-in
      const cloudCol = new THREE.Color(timeOfDay === "night" ? "#506485" : "#FFFFFF").lerp(
        new THREE.Color("#2D3748"),
        stormProgress * 0.92
      );
      cloudMat.color.copy(cloudCol);
      cloudMat.opacity = 0.76 + stormProgress * 0.23;

      cloudConfigs.forEach((cfg, idx) => {
        const driftAngle = cfg.angle + (reduceMotion ? 0 : elapsedTime * (0.025 + idx * 0.004) * windFactor);
        const radius = cfg.baseDist * (1.0 - stormProgress * 0.52);
        const height = cfg.baseY - stormProgress * 2.4;
        cfg.cluster.position.set(Math.cos(driftAngle) * radius, height, Math.sin(driftAngle) * radius);
        cfg.cluster.scale.setScalar(1.0 + stormProgress * 0.82);
      });

      // Rain draw range & shader uniforms scaled by stormProgress
      const activeRainDrops = Math.round(maxRain * stormProgress);
      rainGeo.setDrawRange(0, activeRainDrops * 2);
      rainUniforms.uTime.value = elapsedTime;
      rainUniforms.uSpeed.value = 13.0 + stormProgress * 14.0;
      rainUniforms.uLength.value = 0.35 + stormProgress * 0.6;
      rainUniforms.uSlant.value = 0.06 + stormProgress * 0.18;
      rainUniforms.uOpacity.value = stormProgress * 0.74;

      if (!reduceMotion) {
        windClock += dt * windFactor;
        grassUniforms.uTime.value = elapsedTime;
        grassUniforms.uWind.value = windFactor;

        for (const bt of backdropTrees) {
          bt.update(windClock);
        }

        if (biomeUpdateHook) {
          biomeUpdateHook(elapsedTime, dt);
        }

        if (motes.visible) {
          moteMat.opacity = timeOfDay === "night" ? 0.92 : 0.48;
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
      clearBiomeProps();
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
      if (moonTex) moonTex.dispose();
    },
  };
}
