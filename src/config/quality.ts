/**
 * GPU quality tiers (plan §2.3, §3.1). Two tiers, not three: `useDetectGPU().tier`
 * (from `detect-gpu`, 0-3) collapses to `low` at `tier <= 1`, `high` otherwise —
 * the plan only ever branches render settings on that one boundary, never
 * on a finer split.
 *
 * RESOLVED (fix/m18) — the antialiasing inconsistency flagged here since
 * M5 (the plan's own §2.3 contradicts itself on whether low tier keeps
 * it) is now settled by a real report: low tier with `antialias: false`
 * produced exactly the "jagged edges on every model" symptom a real
 * visual check found. Both tiers keep antialiasing on now.
 *
 * `dpr` is deliberately **not** a field here anymore (fix/m19) — it used
 * to be, gated on `tierName`, until a real report confirmed that gate
 * changed nothing: `useDetectGPU()`'s classification is a one-shot,
 * static heuristic that can misjudge a specific real device, and this
 * project has no way to verify it against hardware it doesn't have.
 * `Stage.tsx` now starts every tier at the real `devicePixelRatio`
 * (capped at 2) and runs `PerformanceMonitor` unconditionally — *measured*
 * frame rate decides the floor, not a GPU-string guess made once at
 * startup. `screenTextureTier` stays tier-gated on purpose: it's a
 * one-time texture-resolution choice with no live performance signal to
 * adapt from the way DPR has one (frame rate) to react to.
 */
export type QualityTierName = "low" | "high";

export interface QualityTier {
  antialias: boolean;
  /** Which screen-texture resolution tier (plan §3.1: S/M/L) this render tier uses — low tier always uses M, never the sharper L, regardless of viewport width. */
  screenTextureTier: "S" | "M" | "L";
}

export const QUALITY_TIERS: Record<QualityTierName, QualityTier> = {
  low: { antialias: true, screenTextureTier: "M" },
  high: { antialias: true, screenTextureTier: "M" }, // screenTextureTier here is a floor; useViewportProfile (M8+) raises it to L on a wide/high-DPR desktop
};

/** `useDetectGPU().tier <= 1` is "low" (plan §2.3) — kept only for `screenTextureTier`'s own gate now; DPR/antialias/PerformanceMonitor no longer read this (fix/m19). */
export function qualityTierForGPU(gpuTier: number): QualityTierName {
  return gpuTier <= 1 ? "low" : "high";
}
