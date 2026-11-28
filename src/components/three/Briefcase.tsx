"use client";

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getMaterialRegistry } from "@/components/three/materials/materialRegistry";
import { roundedRectShape } from "@/components/three/geometry/roundedRectShape";
import { useCanvasTexture } from "@/components/three/textures/useCanvasTexture";
import { CH } from "@/config/chapters";
import { chapterIndexAt, chapterProgressAt } from "@/features/scroll/chapterMath";
import { scrollStore } from "@/features/scroll/scrollStore";
import { poseAt } from "@/features/choreography/keyframes";
import { SPRING, createSpring, stepSpring } from "@/features/choreography/springs";
import { clamp, clamp01, smoothstep } from "@/lib/math/ease";
import { viewportStore } from "@/hooks/useViewportProfile";

/**
 * The procedural briefcase — ported 1:1 from the artifact's `_buildCase`
 * (`docs/reference/artifact-a/Hero.dc.html`, lines 871-955) and the
 * briefcase-only portion of `_certs` (1383-1407; `CertPlates.tsx` owns
 * the certificate-flight portion of that same function).
 *
 * Real leather bump mapping (a procedural grain canvas as `bumpMap`, not
 * just color), stitching drawn into a dashed-line texture (not geometry),
 * and hasps/lid springs via this project's own `createSpring`/`stepSpring`
 * (the artifact inlines its own `_sp` for these — same integrator, just
 * not factored out there).
 */

const CASE_WIDTH = 1.3;
const CASE_DEPTH = 0.9;
const BODY_HEIGHT = 0.2;
const LID_HEIGHT = 0.085;
const WALL_THICKNESS = 0.045;
const CORNER_RADIUS = 0.075;

/** Base position (no entry/exit slide, no lean) — same X/Z the cameraFit weighted points already use for this object (M8's `wC`). */
const BASE_POSITION_DESKTOP: readonly [number, number] = [2.3, 1.45];
const BASE_POSITION_COMPACT_OFFSET: readonly [number, number] = [0.3, 2.8];

const LID_PIVOT: readonly [number, number, number] = [0, BODY_HEIGHT, -CASE_DEPTH / 2];
const HASP_X = 0.43;
const HASP_LOCAL_POSITION: readonly [number, number, number] = [HASP_X, 0.048, CASE_DEPTH + 0.009];

function ringShape(width: number, depth: number, radius: number, thickness: number): THREE.Shape {
  const shape = roundedRectShape(width, depth, radius);
  shape.holes.push(roundedRectShape(width - 2 * thickness, depth - 2 * thickness, Math.max(0.012, radius - thickness)));
  return shape;
}

/** Procedural leather grain (artifact `_grainTex`, deterministic LCG seed 7) — a real bump map, not just a color texture. */
function drawLeatherGrain(ctx: CanvasRenderingContext2D): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, w, h);
  let seed = 7;
  const next = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  for (let i = 0; i < 180; i++) {
    const x = next() * w;
    const y = next() * h;
    const radius = 1 + next() * 2.5;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(0,0,0,0.06)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.moveTo(next() * w, next() * h);
    ctx.bezierCurveTo(next() * w, next() * h, next() * w, next() * h, next() * w, next() * h);
    ctx.stroke();
  }
}

/** Dashed stitching, drawn into a texture (artifact `stitchH`) — not geometry. */
function drawStitching(ctx: CanvasRenderingContext2D, rows: number): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(200,180,106,0.85)";
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 9]);
  for (let i = 0; i < rows; i++) {
    const y = (h / (rows + 1)) * (i + 1);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

function drawLiningTexture(ctx: CanvasRenderingContext2D): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = "#1b1914";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(238,233,223,0.08)";
  ctx.lineWidth = 1;
  for (let x = -h; x < w; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + h, 0);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(230,216,74,0.6)";
  ctx.setLineDash([3, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, h - 48);
  ctx.setLineDash([]);
  ctx.font = '600 28px "Martian Mono", ui-monospace, monospace';
  ctx.fillStyle = "rgba(238,233,223,0.55)";
  ctx.textAlign = "center";
  ctx.fillText("CREDENCIALES · 05", w / 2, h / 2);
  ctx.textAlign = "left";
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// fix/m22: the lid's own decorative face (artifact `topTex`, lines
// 916-924 — the recessed panel, the dashed gold perimeter stitching, and
// the embossed "IZ" monogram) was never ported. This port only had the
// bare leather underneath, which is the "muy crudo" look Ivo's reference
// comparison flagged.
function drawLidTopDecoration(ctx: CanvasRenderingContext2D): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  roundedRectPath(ctx, 70, 70, w - 140, h - 140, 40);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 2;
  roundedRectPath(ctx, 71, 72, w - 142, h - 142, 40);
  ctx.stroke();
  ctx.setLineDash([16, 12]);
  ctx.strokeStyle = "rgba(200,180,106,0.9)";
  ctx.lineWidth = 5;
  roundedRectPath(ctx, 30, 30, w - 60, h - 60, 58);
  ctx.stroke();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "rgba(200,180,106,0.55)";
  roundedRectPath(ctx, 88, 88, w - 176, h - 176, 30);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '800 230px "Schibsted Grotesk", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillText("IZ", w / 2 + 2, h / 2 - 38 + 3);
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.fillText("IZ", w / 2, h / 2 - 38);
}

/** Artifact `npTex` (line 929) — the engraved name plate's text layer. */
function drawNamePlateText(ctx: CanvasRenderingContext2D): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(40,32,12,0.85)";
  ctx.font = '600 34px "Martian Mono", ui-monospace, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("IVO ZANACCHI", w / 2, h / 2 + 2);
}

export interface BriefcaseHandle {
  group: THREE.Group;
  caseLidGroup: THREE.Group;
}

export const Briefcase = forwardRef<BriefcaseHandle>(function Briefcase(_props, ref) {
  const mat = getMaterialRegistry();
  const groupRef = useRef<THREE.Group>(null);
  const caseLidRef = useRef<THREE.Group>(null);
  const leftHaspRef = useRef<THREE.Group>(null);
  const rightHaspRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const lidSpring = useRef(createSpring(0));
  const leftHaspSpring = useRef(createSpring(0));
  const rightHaspSpring = useRef(createSpring(0));

  const bodyGeometry = useMemo(() => {
    const geometry = new THREE.ExtrudeGeometry(roundedRectShape(CASE_WIDTH, CASE_DEPTH, CORNER_RADIUS), {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3,
      curveSegments: 10,
    });
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }, []);
  const wallsGeometry = useMemo(() => {
    const geometry = new THREE.ExtrudeGeometry(ringShape(CASE_WIDTH, CASE_DEPTH, CORNER_RADIUS, WALL_THICKNESS), { depth: BODY_HEIGHT, bevelEnabled: false, curveSegments: 10 });
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }, []);
  const lipGeometry = useMemo(() => {
    const geometry = new THREE.ExtrudeGeometry(ringShape(CASE_WIDTH + 0.01, CASE_DEPTH + 0.01, CORNER_RADIUS, WALL_THICKNESS * 0.6), { depth: 0.012, bevelEnabled: false, curveSegments: 10 });
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }, []);
  const liningGeometry = useMemo(() => new THREE.PlaneGeometry(CASE_WIDTH - 2 * WALL_THICKNESS, CASE_DEPTH - 2 * WALL_THICKNESS), []);
  // fix/m21 (the real cause of the lid looking undersized/pushed back,
  // confirmed from real screenshots and a re-diff against `_buildCase`,
  // lines 911-914): the artifact explicitly offsets every lid piece
  // `+CASE_DEPTH/2` in Z (`lw.position.z = D/2`, etc.) — this port built
  // the same ring/top shapes centered on the hinge group's own origin
  // with no such offset, so once rotated into place the lid's own front
  // half never reached past the hinge at all, leaving roughly the front
  // half of the body uncovered (exactly the open gap in the screenshots)
  // and the open lid reading as floating disconnected from the body.
  // Also corrects the wall/top depth split (`HL - 0.028` / `0.028`, not
  // `LID_HEIGHT` / `0.012` — the artifact's own two pieces sum to the
  // real `LID_HEIGHT`, this port's didn't) and the top's bevel (`0.008`,
  // not `0.004` — the artifact's `ext(shape, depth, bev)` helper applies
  // the same `bev` value to both bevelThickness and bevelSize).
  const caseLidWallGeometry = useMemo(() => {
    const geometry = new THREE.ExtrudeGeometry(ringShape(CASE_WIDTH, CASE_DEPTH, CORNER_RADIUS, WALL_THICKNESS), { depth: LID_HEIGHT - 0.028, bevelEnabled: false, curveSegments: 10 });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, 0, CASE_DEPTH / 2);
    return geometry;
  }, []);
  const caseLidTopGeometry = useMemo(() => {
    const geometry = new THREE.ExtrudeGeometry(roundedRectShape(CASE_WIDTH, CASE_DEPTH, CORNER_RADIUS), { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 10 });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, LID_HEIGHT - 0.028, CASE_DEPTH / 2);
    return geometry;
  }, []);
  // fix/m22: the lid's own brass edge (`llip` in the artifact, line 914)
  // was never ported — only the body's (`lipGeometry` above) was. Same
  // ring shape/size as the body's lip, same `+CASE_DEPTH/2` Z offset the
  // other lid pieces now get.
  const lidLipGeometry = useMemo(() => {
    const geometry = new THREE.ExtrudeGeometry(ringShape(CASE_WIDTH + 0.01, CASE_DEPTH + 0.01, CORNER_RADIUS, WALL_THICKNESS * 0.6), { depth: 0.012, bevelEnabled: false, curveSegments: 10 });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, 0, CASE_DEPTH / 2);
    return geometry;
  }, []);
  // fix/m22 (real bug, confirmed against `_buildCase` line 901): the
  // artifact's handle curve sits on the body's *front* edge (every point
  // at `D/2 + …` in Z) and arcs forward-and-down as it rises, not
  // straight up in a vertical plane at `z=0` — this port's points all
  // had `z=0`, so the handle sat over the case's own center, exactly
  // where the lid swings through on its way open (the overlap Ivo's
  // screenshots show). Also the mesh below no longer adds its own
  // `position` — the artifact never translates this mesh either, its
  // curve points are already the final body-local coordinates.
  const handleCurve = useMemo(() => {
    const points = [
      new THREE.Vector3(-0.21, BODY_HEIGHT - 0.05, CASE_DEPTH / 2 + 0.012),
      new THREE.Vector3(-0.19, BODY_HEIGHT - 0.085, CASE_DEPTH / 2 + 0.08),
      new THREE.Vector3(-0.08, BODY_HEIGHT - 0.11, CASE_DEPTH / 2 + 0.125),
      new THREE.Vector3(0.08, BODY_HEIGHT - 0.11, CASE_DEPTH / 2 + 0.125),
      new THREE.Vector3(0.19, BODY_HEIGHT - 0.085, CASE_DEPTH / 2 + 0.08),
      new THREE.Vector3(0.21, BODY_HEIGHT - 0.05, CASE_DEPTH / 2 + 0.012),
    ];
    return new THREE.CatmullRomCurve3(points);
  }, []);
  const handleGeometry = useMemo(() => new THREE.TubeGeometry(handleCurve, 48, 0.021, 12, false), [handleCurve]);
  // fix/m22: the handle's own brass anchor plates + through-pins
  // (`_buildCase` line 903) were never ported — the handle floated with
  // no hardware fixing it to the body, part of why the reference looks
  // "unfinished" by comparison.
  const handleAnchorGeometry = useMemo(() => new THREE.BoxGeometry(0.06, 0.05, 0.028), []);
  const handlePinGeometry = useMemo(() => new THREE.CylinderGeometry(0.008, 0.008, 0.074, 10), []);
  const haspPlateGeometry = useMemo(() => new THREE.BoxGeometry(0.07, 0.09, 0.012), []);
  const haspRidgeGeometry = useMemo(() => new THREE.BoxGeometry(0.07, 0.015, 0.016), []);

  useEffect(() => {
    return () => {
      bodyGeometry.dispose();
      wallsGeometry.dispose();
      lipGeometry.dispose();
      liningGeometry.dispose();
      caseLidWallGeometry.dispose();
      caseLidTopGeometry.dispose();
      lidLipGeometry.dispose();
      handleGeometry.dispose();
      handleAnchorGeometry.dispose();
      handlePinGeometry.dispose();
      haspPlateGeometry.dispose();
      haspRidgeGeometry.dispose();
    };
  }, [bodyGeometry, wallsGeometry, lipGeometry, liningGeometry, caseLidWallGeometry, caseLidTopGeometry, lidLipGeometry, handleGeometry, handleAnchorGeometry, handlePinGeometry, haspPlateGeometry, haspRidgeGeometry]);

  const grain = useCanvasTexture({ width: 256, height: 256 });
  useEffect(() => {
    grain.redrawIfKeyChanged("grain", drawLeatherGrain);
    grain.texture.wrapS = THREE.RepeatWrapping;
    grain.texture.wrapT = THREE.RepeatWrapping;
    grain.texture.repeat.set(2, 2);
  }, [grain]);
  const leatherWithGrain = useMemo(() => {
    const material = mat.leather.clone();
    material.bumpMap = grain.texture;
    material.bumpScale = 1.4;
    return material;
  }, [mat.leather, grain.texture]);
  useEffect(() => () => leatherWithGrain.dispose(), [leatherWithGrain]);

  const stitching = useCanvasTexture({ width: 512, height: 128 });
  useEffect(() => {
    stitching.redrawIfKeyChanged("stitch", (ctx) => drawStitching(ctx, 2));
  }, [stitching]);
  const stitchMaterial = useMemo(
    () => new THREE.MeshBasicMaterial({ map: stitching.texture, transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }),
    [stitching.texture],
  );
  useEffect(() => () => stitchMaterial.dispose(), [stitchMaterial]);
  const stitchGeometry = useMemo(() => new THREE.PlaneGeometry(CASE_WIDTH - 0.08, BODY_HEIGHT - 0.03), []);
  const lidStitchGeometry = useMemo(() => new THREE.PlaneGeometry(CASE_WIDTH - 0.08, LID_HEIGHT - 0.02), []);
  useEffect(() => {
    return () => {
      stitchGeometry.dispose();
      lidStitchGeometry.dispose();
    };
  }, [stitchGeometry, lidStitchGeometry]);

  const lining = useCanvasTexture({ width: 1024, height: 686 });
  useEffect(() => {
    lining.redrawIfKeyChanged("lining", drawLiningTexture);
  }, [lining]);
  const liningMaterial = useMemo(() => new THREE.MeshStandardMaterial({ map: lining.texture, roughness: 0.95, side: THREE.DoubleSide }), [lining.texture]);
  useEffect(() => () => liningMaterial.dispose(), [liningMaterial]);

  // fix/m22: the lid's decorative face + the engraved name plate (both
  // missing from this port — see the two draw functions above).
  const lidTopDecoration = useCanvasTexture({ width: 1024, height: 709 });
  useEffect(() => {
    lidTopDecoration.redrawIfKeyChanged("lid-top", drawLidTopDecoration);
  }, [lidTopDecoration]);
  const lidTopMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ map: lidTopDecoration.texture, transparent: true, roughness: 0.6, depthWrite: false, side: THREE.DoubleSide }),
    [lidTopDecoration.texture],
  );
  useEffect(() => () => lidTopMaterial.dispose(), [lidTopMaterial]);
  const lidTopDecorationGeometry = useMemo(() => new THREE.PlaneGeometry(CASE_WIDTH, CASE_DEPTH), []);

  const namePlateTextTexture = useCanvasTexture({ width: 512, height: 100 });
  useEffect(() => {
    namePlateTextTexture.redrawIfKeyChanged("name-plate", drawNamePlateText);
  }, [namePlateTextTexture]);
  const namePlateMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ map: namePlateTextTexture.texture, transparent: true, metalness: 0.6, roughness: 0.4, depthWrite: false, side: THREE.DoubleSide }),
    [namePlateTextTexture.texture],
  );
  useEffect(() => () => namePlateMaterial.dispose(), [namePlateMaterial]);
  const namePlateGeometry = useMemo(() => new THREE.BoxGeometry(0.36, 0.008, 0.07), []);
  const namePlateTextGeometry = useMemo(() => new THREE.PlaneGeometry(0.34, 0.066), []);
  useEffect(() => {
    return () => {
      lidTopDecorationGeometry.dispose();
      namePlateGeometry.dispose();
      namePlateTextGeometry.dispose();
    };
  }, [lidTopDecorationGeometry, namePlateGeometry, namePlateTextGeometry]);

  useFrame((_state, delta) => {
    const group = groupRef.current;
    const caseLid = caseLidRef.current;
    const leftHasp = leftHaspRef.current;
    const rightHasp = rightHaspRef.current;
    const light = lightRef.current;
    if (!group || !caseLid || !leftHasp || !rightHasp || !light) return;

    const reduced = scrollStore.reduced;
    const p = scrollStore.p;
    const chapter = CH[chapterIndexAt(p, CH)];
    const visible = p > 3.1 && p < 6.85;
    group.visible = visible;
    if (!visible) {
      lidSpring.current.x = 0;
      lidSpring.current.v = 0;
      leftHaspSpring.current.x = 0;
      rightHaspSpring.current.x = 0;
      return;
    }

    const k = chapter.id === "cert" ? chapterProgressAt(p, chapter) : p < 3.4 ? 0 : 1;
    const compact = viewportStore.compact;
    const pose = poseAt(p);

    const inEase = smoothstep(3.12, 3.58, p);
    const outEase = smoothstep(6.5, 6.82, p);
    // Artifact: `ease = 1 - (1 - inE)³` applied to entry only — exit uses `outE` raw, no extra cubic easing.
    const entryOffset = (1 - inEase) ** 3 * 4.4;
    const exitOffset = outEase * 4.6;
    const baseX = compact ? pose.mac[0] + BASE_POSITION_COMPACT_OFFSET[0] : BASE_POSITION_DESKTOP[0];
    const baseZ = compact ? BASE_POSITION_COMPACT_OFFSET[1] : BASE_POSITION_DESKTOP[1];
    const lean = clamp(scrollStore.vel, -2.5, 2.5);

    group.position.set(baseX + entryOffset + exitOffset, 0, baseZ);
    group.rotation.set(0, lean * 0.02, 0);

    const openWindow = smoothstep(0.07, 0.15, k) * (1 - smoothstep(0.925, 0.955, k));
    const lidTargetAngle = (compact ? 1.45 : 1.82) * openWindow;
    const lidAngle = stepSpring(lidSpring.current, lidTargetAngle, SPRING.briefcase.K, SPRING.briefcase.C, delta, reduced);
    caseLid.rotation.x = -lidAngle;

    const haspOn = (index: number) => smoothstep(0.03 + index * 0.012, 0.05 + index * 0.012, k) * (1 - smoothstep(0.955, 0.97, k));
    const leftAngle = stepSpring(leftHaspSpring.current, 1.85 * haspOn(0), SPRING.latches.K, SPRING.latches.C, delta, reduced);
    const rightAngle = stepSpring(rightHaspSpring.current, 1.85 * haspOn(1), SPRING.latches.K, SPRING.latches.C, delta, reduced);
    leftHasp.rotation.x = leftAngle;
    rightHasp.rotation.x = rightAngle;

    light.intensity = 0.9 * clamp01(lidAngle / 1.5);
  });

  useImperativeHandle(ref, () => ({ group: groupRef.current as THREE.Group, caseLidGroup: caseLidRef.current as THREE.Group }), []);

  return (
    <group ref={groupRef} visible={false}>
      <mesh geometry={bodyGeometry} material={leatherWithGrain} />
      <mesh geometry={wallsGeometry} material={leatherWithGrain} />
      <mesh geometry={lipGeometry} material={mat.brass} />
      <mesh geometry={liningGeometry} material={liningMaterial} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} />
      <mesh geometry={stitchGeometry} material={stitchMaterial} position={[0, BODY_HEIGHT / 2, CASE_DEPTH / 2 - 0.005]} />
      <mesh geometry={handleGeometry} material={leatherWithGrain} />
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <mesh geometry={handleAnchorGeometry} material={mat.brass} position={[sx * 0.21, BODY_HEIGHT - 0.05, CASE_DEPTH / 2 + 0.012]} />
          <mesh geometry={handlePinGeometry} material={mat.brass} rotation={[0, 0, Math.PI / 2]} position={[sx * 0.21, BODY_HEIGHT - 0.05, CASE_DEPTH / 2 + 0.03]} />
        </group>
      ))}
      <pointLight ref={lightRef} color={0xf2e6a0} intensity={0} distance={2.2} decay={2} position={[0, 0.45, 0.25]} />

      <group ref={caseLidRef} position={LID_PIVOT}>
        <mesh geometry={caseLidWallGeometry} material={leatherWithGrain} />
        <mesh geometry={caseLidTopGeometry} material={leatherWithGrain} />
        <mesh geometry={lidLipGeometry} material={mat.brass} />
        {/* fix/m22: `CASE_DEPTH + 0.0015` (not `CASE_DEPTH / 2 - 0.005`)
            — this group is already pivoted at `-CASE_DEPTH/2`, so the
            stitching needs the same local offset the artifact's `lst`
            uses to land on the lid's real front edge, not near its
            center (`_buildCase` line 932: `lst.position.set(0,
            HL/2-0.006, D+0.0015)`). */}
        <mesh geometry={lidStitchGeometry} material={stitchMaterial} position={[0, LID_HEIGHT / 2 - 0.006, CASE_DEPTH + 0.0015]} />
        <mesh geometry={lidTopDecorationGeometry} material={lidTopMaterial} rotation={[-Math.PI / 2, 0, 0]} position={[0, LID_HEIGHT + 0.0095, CASE_DEPTH / 2]} />
        <mesh geometry={namePlateGeometry} material={mat.brass} position={[0, LID_HEIGHT + 0.012, CASE_DEPTH - 0.17]} />
        <mesh geometry={namePlateTextGeometry} material={namePlateMaterial} rotation={[-Math.PI / 2, 0, 0]} position={[0, LID_HEIGHT + 0.0165, CASE_DEPTH - 0.17]} />

        <group ref={leftHaspRef} position={[-HASP_LOCAL_POSITION[0], HASP_LOCAL_POSITION[1], HASP_LOCAL_POSITION[2]]}>
          <mesh geometry={haspPlateGeometry} material={mat.brass} />
          <mesh geometry={haspRidgeGeometry} material={mat.aluD} position={[0, -0.03, 0.005]} />
        </group>
        <group ref={rightHaspRef} position={HASP_LOCAL_POSITION}>
          <mesh geometry={haspPlateGeometry} material={mat.brass} />
          <mesh geometry={haspRidgeGeometry} material={mat.aluD} position={[0, -0.03, 0.005]} />
        </group>
      </group>
    </group>
  );
});

export default Briefcase;
