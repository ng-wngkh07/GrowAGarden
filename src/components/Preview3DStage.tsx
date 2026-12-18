"use client";

import { useEffect, useRef, useState } from "react";
import { getCatalogItemById, type CharizardBranch } from "@/lib/catalog";

interface Preview3DStageProps {
  itemId: string;
  level: number;
  silhouette?: boolean;
  evolutionBranch?: CharizardBranch | null;
  interactive?: boolean;
  size?: number;
  className?: string;
}

export function Preview3DStage({
  itemId,
  level,
  silhouette = false,
  evolutionBranch = null,
  interactive = false,
  size = 160,
  className = "",
}: Preview3DStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  // Thumbnail mode: dynamically imports WebGL renderer strictly on client (SSR-safe)
  useEffect(() => {
    if (interactive) return;
    let cancelled = false;
    import("@/lib/scene3d/thumbnailRenderer")
      .then(({ renderCatalogThumbnail }) =>
        renderCatalogThumbnail({ itemId, level, silhouette, evolutionBranch })
      )
      .then((url) => {
        if (!cancelled && url) setThumbUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [interactive, itemId, level, silhouette, evolutionBranch]);

  // Interactive 3D Viewport mode: live rotatable Three.js model (SSR-safe dynamic imports)
  useEffect(() => {
    if (!interactive) return;
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let cleanupFn: (() => void) | null = null;

    Promise.all([
      import("three"),
      import("three/examples/jsm/controls/OrbitControls.js"),
      import("@/lib/scene3d/animeCharacterFactory"),
      import("@/lib/scene3d/realisticPlantFactory"),
    ])
      .then(([THREE, { OrbitControls }, { createAnimeCharacterRig }, { createPlantRig }]) => {
        if (cancelled || !containerRef.current) return;

        let renderer: import("three").WebGLRenderer;
        try {
          renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        } catch {
          return;
        }

        const w = container.clientWidth || size;
        const h = container.clientHeight || size;
        renderer.setSize(w, h);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1;
        container.innerHTML = "";
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 40);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.enablePan = false;
        controls.autoRotate = true;
        controls.autoRotateSpeed = silhouette ? 1.1 : 1.8;

        const amb = new THREE.AmbientLight("#FFFFFF", silhouette ? 0.85 : 1.15);
        const key = new THREE.DirectionalLight("#FFF8E8", silhouette ? 0.7 : 1.9);
        key.position.set(3, 5, 4);
        const rim = new THREE.DirectionalLight(silhouette ? "#34D399" : "#93C5FD", 0.9);
        rim.position.set(-3, 2, -4);
        scene.add(amb, key, rim);

        const item = getCatalogItemById(itemId);
        let updateRig: ((t: number, dt: number) => void) | null = null;
        let disposeRig: (() => void) | null = null;
        let subject: import("three").Object3D;

        const pedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 1.25, 0.12, 24),
          new THREE.MeshStandardMaterial({
            color: silhouette ? "#111916" : item.palette.primary,
            roughness: 0.7,
            transparent: true,
            opacity: 0.25,
          })
        );
        pedestal.position.y = -0.06;
        scene.add(pedestal);

        const fitCameraToSubject = () => {
          subject.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(subject);
          const center = new THREE.Vector3();
          const boxSize = new THREE.Vector3();
          box.getCenter(center);
          box.getSize(boxSize);
          const dist = Math.max(boxSize.x, boxSize.y, boxSize.z, 1.2) * 1.9;
          camera.position.set(center.x + dist * 0.25, center.y + dist * 0.18, center.z + dist);
          controls.target.copy(center);
        };

        if (item.category === "character") {
          const rig = createAnimeCharacterRig(itemId, level, {
            silhouette,
            evolutionBranch,
          });
          subject = rig.root;
          updateRig = (t, dt) => rig.update(t, dt);
          disposeRig = () => rig.dispose();
          rig.ready.then(() => {
            if (!cancelled) fitCameraToSubject();
          }).catch(() => {});
        } else if (item.plantSpecies) {
          const rig = createPlantRig(item.plantSpecies, level, {
            targetMaxHeight: 2.3,
            useLod: false,
            silhouette,
          });
          subject = rig.root;
          updateRig = (t, dt) => rig.update(t, 1.0, dt);
          disposeRig = () => rig.dispose();
        } else {
          const g = new THREE.Group();
          const dome = new THREE.Mesh(
            new THREE.CylinderGeometry(1.0, 0.85, 0.22, 20),
            new THREE.MeshStandardMaterial({ color: item.palette.primary, roughness: 0.6 })
          );
          dome.position.y = 0.11;
          const orb = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.45, 0),
            new THREE.MeshStandardMaterial({
              color: item.palette.accent,
              emissive: item.palette.aura,
              emissiveIntensity: 0.5,
            })
          );
          orb.position.y = 0.85;
          g.add(dome, orb);
          subject = g;
          updateRig = (t) => {
            orb.rotation.y = t * 1.4;
          };
        }

        scene.add(subject);
        fitCameraToSubject();

        let visible = false, last = 0, elapsed = 0;
        const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
        observer.observe(container);
        let rafId = 0;
        const animate = () => {
          rafId = window.requestAnimationFrame(animate);
          const now = performance.now();
          if (!visible || document.hidden || now-last < (interactive ? 15 : 40)) return;
          const dt = Math.min((now-last)/1000, 0.05);
          last = now;
          elapsed += dt;
          if (updateRig) updateRig(elapsed, dt);
          controls.update();
          renderer.render(scene, camera);
        };
        animate();

        cleanupFn = () => {
          observer.disconnect();
          window.cancelAnimationFrame(rafId);
          controls.dispose();
          if (disposeRig) disposeRig();
          pedestal.geometry.dispose();
          (pedestal.material as import("three").Material).dispose();
          renderer.dispose();
        };
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      cleanupFn?.();
    };
  }, [interactive, itemId, level, silhouette, evolutionBranch, size]);

  if (!interactive) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-[#EAF2EC]/70 to-[#D8E7DC]/40 ${className}`}
        style={{ width: size, height: size }}
      >
        {thumbUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbUrl}
            alt={silhouette ? "Chưa mở khóa (3D)" : "Mô hình 3D"}
            className="h-full w-full object-contain select-none"
            draggable={false}
          />
        ) : (
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#1E6B45] border-t-transparent" />
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#13241C] to-[#1E3B2E] ${className}`}
      style={{ width: size, height: size }}
      aria-label="Mô hình 3D tương tác"
    />
  );
}
