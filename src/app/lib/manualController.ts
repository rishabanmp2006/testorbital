// ─── manualController.ts ──────────────────────────────────────────────────────
// Manages all state and logic for Manual Mode operations.
// In Manual Mode: human sees alerts, must manually decide & apply maneuvers.

export interface ManualState {
  pendingAlerts: ManualAlert[]
  selectedAction: "increase" | "decrease" | null
  decisionTimeMs: number           // how long user took to respond
  decisionStartTime: number | null // timestamp when alert was shown
  appliedManeuvers: AppliedManeuver[]
  humanDelaySimMs: number          // simulated human reaction delay
}

export interface ManualAlert {
  id: string
  satName: string
  riskScore: number          // 0–100
  distanceKm: number
  timeToImpactMin: number
  timestamp: number
  acknowledged: boolean
  resolved: boolean
}

export interface AppliedManeuver {
  satName: string
  action: "increase" | "decrease"
  altChangedKm: number
  riskBefore: number
  riskAfter: number
  distanceBefore: number
  distanceAfter: number
  decisionTimeMs: number
  timestamp: number
}

export function createManualState(): ManualState {
  return {
    pendingAlerts: [],
    selectedAction: null,
    decisionTimeMs: 0,
    decisionStartTime: null,
    appliedManeuvers: [],
    humanDelaySimMs: 0,
  }
}

export function addManualAlert(
  state: ManualState,
  satName: string,
  riskScore: number,
  distanceKm: number,
  timeToImpactMin: number
): ManualState {
  const existing = state.pendingAlerts.find(a => a.satName === satName && !a.resolved)
  if (existing) return state

  const alert: ManualAlert = {
    id: `manual-${Date.now()}-${Math.random()}`,
    satName,
    riskScore,
    distanceKm,
    timeToImpactMin,
    timestamp: Date.now(),
    acknowledged: false,
    resolved: false,
  }

  return {
    ...state,
    pendingAlerts: [...state.pendingAlerts, alert],
    decisionStartTime: state.decisionStartTime ?? Date.now(),
  }
}

export function acknowledgeAlert(state: ManualState, alertId: string): ManualState {
  return {
    ...state,
    pendingAlerts: state.pendingAlerts.map(a =>
      a.id === alertId ? { ...a, acknowledged: true } : a
    ),
    decisionStartTime: state.decisionStartTime ?? Date.now(),
  }
}

export function selectManualAction(
  state: ManualState,
  action: "increase" | "decrease"
): ManualState {
  return { ...state, selectedAction: action }
}

export function applyManualManeuver(
  state: ManualState,
  satName: string,
  riskBefore: number,
  distanceBefore: number
): { newState: ManualState; maneuver: AppliedManeuver } {
  const decisionTimeMs = state.decisionStartTime
    ? Date.now() - state.decisionStartTime
    : 8000 + Math.random() * 4000

  const action = state.selectedAction ?? "increase"
  const altChange = action === "increase" ? 1.5 + Math.random() * 1.5 : -(0.5 + Math.random())

  // Manual maneuver is less optimal — human picks suboptimal delta-v
  const riskReductionFactor = action === "increase" ? 0.55 + Math.random() * 0.15 : 0.7 + Math.random() * 0.1
  const riskAfter = Math.max(2, riskBefore * riskReductionFactor)
  const distanceAfter = distanceBefore + (action === "increase" ? 2.1 + Math.random() * 0.8 : 0.9 + Math.random() * 0.5)

  const maneuver: AppliedManeuver = {
    satName,
    action,
    altChangedKm: altChange,
    riskBefore,
    riskAfter,
    distanceBefore,
    distanceAfter,
    decisionTimeMs,
    timestamp: Date.now(),
  }

  const newState: ManualState = {
    ...state,
    selectedAction: null,
    decisionStartTime: null,
    decisionTimeMs,
    pendingAlerts: state.pendingAlerts.map(a =>
      a.satName === satName ? { ...a, resolved: true } : a
    ),
    appliedManeuvers: [...state.appliedManeuvers, maneuver],
  }

  return { newState, maneuver }
}

export function getManualStats(state: ManualState) {
  const resolved = state.appliedManeuvers
  const avgDecisionMs = resolved.length
    ? resolved.reduce((s, m) => s + m.decisionTimeMs, 0) / resolved.length
    : 0
  const avgRiskReduction = resolved.length
    ? resolved.reduce((s, m) => s + (1 - m.riskAfter / m.riskBefore), 0) / resolved.length
    : 0
  return { avgDecisionMs, avgRiskReduction, totalManeuvers: resolved.length }
}
