// ─── comparisonEngine.ts ──────────────────────────────────────────────────────
// Generates structured BEFORE vs AFTER comparison data for display panel.

export interface ComparisonSnapshot {
  mode: "manual" | "autonomous"
  satName: string
  timestamp: number

  // BEFORE
  riskBefore: number
  distanceBefore: number        // km
  timeToImpactBefore: number    // minutes

  // AFTER
  riskAfter: number
  distanceAfter: number
  timeToImpactAfter: number

  // Performance
  decisionTimeMs: number
  fuelEfficiency: "Optimal" | "Good" | "Suboptimal"
  altChangeKm: number
  riskReductionPct: number
  deltaV: number                // m/s
  burnDirection: string
}

export interface ComparisonState {
  snapshots: ComparisonSnapshot[]
  demoScenarioActive: boolean
  demoPhase: "idle" | "setup" | "manual" | "autonomous" | "results"
  demoSatName: string | null
}

export function createComparisonState(): ComparisonState {
  return {
    snapshots: [],
    demoScenarioActive: false,
    demoPhase: "idle",
    demoSatName: null,
  }
}

export function recordSnapshot(
  state: ComparisonState,
  snap: ComparisonSnapshot
): ComparisonState {
  return {
    ...state,
    snapshots: [snap, ...state.snapshots].slice(0, 20), // keep last 20
  }
}

export function startDemoScenario(
  state: ComparisonState,
  satName: string
): ComparisonState {
  return {
    ...state,
    demoScenarioActive: true,
    demoPhase: "setup",
    demoSatName: satName,
  }
}

export function advanceDemoPhase(
  state: ComparisonState,
  phase: ComparisonState["demoPhase"]
): ComparisonState {
  return { ...state, demoPhase: phase }
}

export function buildComparisonFromManual(
  satName: string,
  riskBefore: number,
  distanceBefore: number,
  timeToImpactBefore: number,
  decisionTimeMs: number,
  altChange: number
): ComparisonSnapshot {
  const riskAfter = Math.max(2, riskBefore * (0.55 + Math.random() * 0.15))
  const distanceAfter = distanceBefore + (altChange > 0 ? 2.1 + Math.random() * 0.5 : 0.9)
  const riskReductionPct = ((1 - riskAfter / riskBefore) * 100)
  return {
    mode: "manual",
    satName,
    timestamp: Date.now(),
    riskBefore,
    distanceBefore,
    timeToImpactBefore,
    riskAfter: parseFloat(riskAfter.toFixed(1)),
    distanceAfter: parseFloat(distanceAfter.toFixed(2)),
    timeToImpactAfter: timeToImpactBefore + 25 + Math.random() * 20,
    decisionTimeMs,
    fuelEfficiency: "Suboptimal",
    altChangeKm: parseFloat(altChange.toFixed(2)),
    riskReductionPct: parseFloat(riskReductionPct.toFixed(1)),
    deltaV: parseFloat((0.3 + Math.random() * 0.8).toFixed(3)),
    burnDirection: altChange > 0 ? "PROGRADE" : "RETROGRADE",
  }
}

export function buildComparisonFromAuto(
  satName: string,
  riskBefore: number,
  distanceBefore: number,
  timeToImpactBefore: number,
  decisionTimeMs: number,
  altChange: number,
  deltaV: number,
  burnDirection: string
): ComparisonSnapshot {
  const riskReductionPct = 65 + Math.random() * 20
  const riskAfter = Math.max(2, riskBefore * (1 - riskReductionPct / 100))
  const distanceAfter = distanceBefore + altChange * 2.6
  return {
    mode: "autonomous",
    satName,
    timestamp: Date.now(),
    riskBefore,
    distanceBefore,
    timeToImpactBefore,
    riskAfter: parseFloat(riskAfter.toFixed(1)),
    distanceAfter: parseFloat(distanceAfter.toFixed(2)),
    timeToImpactAfter: timeToImpactBefore + 55 + Math.random() * 30,
    decisionTimeMs,
    fuelEfficiency: "Optimal",
    altChangeKm: parseFloat(altChange.toFixed(2)),
    riskReductionPct: parseFloat(riskReductionPct.toFixed(1)),
    deltaV: parseFloat(deltaV.toFixed(3)),
    burnDirection,
  }
}

export function getSideBySideComparison(state: ComparisonState): {
  manual: ComparisonSnapshot | null
  autonomous: ComparisonSnapshot | null
} {
  const manual = state.snapshots.find(s => s.mode === "manual") ?? null
  const autonomous = state.snapshots.find(s => s.mode === "autonomous") ?? null
  return { manual, autonomous }
}
