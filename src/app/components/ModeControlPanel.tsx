"use client"
// ─── ModeControlPanel.tsx ─────────────────────────────────────────────────────
// Full panel: mode toggle, manual controls, autonomous controls,
// comparison panel, decision explanation, demo scenario.

import React, { useState, useEffect, useCallback, useRef } from "react"
import { ModeToggle, OperationalMode } from "./ModeToggle"
import {
  ManualState, createManualState, addManualAlert,
  selectManualAction, applyManualManeuver, getManualStats
} from "../lib/manualController"
import {
  AutonomousState, createAutonomousState, addPlanIfNew,
  executePlan, getAutonomousStats, AutonomousPlan
} from "../lib/autonomousEngine"
import {
  ComparisonState, createComparisonState, recordSnapshot,
  buildComparisonFromManual, buildComparisonFromAuto,
  getSideBySideComparison, startDemoScenario, advanceDemoPhase
} from "../lib/comparisonEngine"

interface Props {
  conjunctions: Array<{ satA: string; satB: string; distance: number; risk: "low" | "medium" | "high"; timeDetected: string }>
  selectedSat: any
  onExecuteManeuver: (satName: string, altChange: number, mode: OperationalMode) => void
  onRunDemoScenario: () => void
  globalRisk: string
}

// ── Animation keyframes injected once ────────────────────────────────────────
const KEYFRAMES = `
@keyframes mode-slide-in { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
@keyframes auto-scan { 0%,100% { opacity:0.4; } 50% { opacity:1; } }
@keyframes risk-pulse-red { 0%,100%{box-shadow:0 0 8px rgba(255,34,0,0.4);} 50%{box-shadow:0 0 22px rgba(255,34,0,0.8);} }
@keyframes risk-pulse-green { 0%,100%{box-shadow:0 0 6px rgba(0,220,150,0.3);} 50%{box-shadow:0 0 18px rgba(0,220,150,0.6);} }
@keyframes demo-flash { 0%{background:rgba(255,220,0,0.0);} 20%{background:rgba(255,220,0,0.18);} 100%{background:rgba(255,220,0,0.0);} }
@keyframes auto-execute { 0%{transform:scaleX(0);} 100%{transform:scaleX(1);} }
@keyframes counter-tick { 0%{transform:scale(1.3);color:#00ffcc;} 100%{transform:scale(1);} }
`

function injectStyles() {
  if (typeof document === "undefined") return
  if (document.getElementById("mode-control-styles")) return
  const style = document.createElement("style")
  style.id = "mode-control-styles"
  style.textContent = KEYFRAMES
  document.head.appendChild(style)
}

// ── Risk score to color ────────────────────────────────────────────────────────
function riskColor(score: number) {
  if (score >= 65) return "#ff2200"
  if (score >= 35) return "#ffaa00"
  return "#00ff88"
}

function riskLabel(score: number) {
  if (score >= 65) return "HIGH"
  if (score >= 35) return "MEDIUM"
  return "LOW"
}

// ── Demo scenario satellites ──────────────────────────────────────────────────
const DEMO_SATS = [
  { name: "STARLINK-3891", risk: 82, distance: 0.4, tca: 12, alt: 548 },
  { name: "COSMOS 2251 DEB", risk: 71, distance: 0.7, tca: 28, alt: 775 },
]

// ── Sub-components ─────────────────────────────────────────────────────────────

function SectionHeader({ children, color = "#00ccff" }: { children: React.ReactNode; color?: string }) {
  return (
    <div style={{
      fontFamily: "'Orbitron', sans-serif",
      fontSize: 9,
      fontWeight: 700,
      letterSpacing: "2.5px",
      color,
      textTransform: "uppercase",
      marginBottom: 8,
      paddingBottom: 5,
      borderBottom: `1px solid ${color}22`,
    }}>{children}</div>
  )
}

function StatRow({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 11 }}>
      <span style={{ color: "rgba(150,200,255,0.5)", fontSize: 10 }}>{label}</span>
      <span style={{ color: valueColor ?? "#e0f4ff", fontWeight: "bold" }}>{value}</span>
    </div>
  )
}

// ── Comparison Panel ──────────────────────────────────────────────────────────
function ComparisonPanel({ compState }: { compState: ComparisonState }) {
  const { manual, autonomous } = getSideBySideComparison(compState)
  if (!manual && !autonomous) return null

  const shared = manual ?? autonomous!

  return (
    <div style={{
      animation: "mode-slide-in 0.4s ease",
      marginTop: 10,
      background: "rgba(0,0,0,0.5)",
      border: "1px solid rgba(0,200,255,0.2)",
      borderRadius: 5,
      overflow: "hidden",
    }}>
      <div style={{
        padding: "8px 12px",
        background: "rgba(0,180,255,0.06)",
        borderBottom: "1px solid rgba(0,180,255,0.15)",
        fontFamily: "'Orbitron', sans-serif",
        fontSize: 8,
        letterSpacing: "2.5px",
        color: "#00ccff",
      }}>
        ◈ BEFORE / AFTER COMPARISON — {shared.satName.slice(0, 20)}
      </div>

      {/* Column headers */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ padding: "6px 10px", textAlign: "center", borderRight: "1px solid rgba(255,255,255,0.06)" }}>
          <div style={{ fontFamily: "'Orbitron', sans-serif", fontSize: 8, color: "rgba(255,140,0,0.7)", letterSpacing: "2px" }}>
            ⚠ BEFORE (MANUAL)
          </div>
        </div>
        <div style={{ padding: "6px 10px", textAlign: "center" }}>
          <div style={{ fontFamily: "'Orbitron', sans-serif", fontSize: 8, color: "rgba(0,220,150,0.7)", letterSpacing: "2px" }}>
            ✓ AFTER (AUTONOMOUS)
          </div>
        </div>
      </div>

      {/* Comparison rows */}
      {[
        {
          label: "RISK SCORE",
          before: manual ? `${manual.riskBefore.toFixed(0)}%` : "—",
          after: autonomous ? `${autonomous.riskAfter?.toFixed(1) ?? "—"}%` : "—",
          beforeColor: manual ? riskColor(manual.riskBefore) : "#999",
          afterColor: autonomous?.riskAfter ? riskColor(autonomous.riskAfter) : "#999",
        },
        {
          label: "SEPARATION",
          before: manual ? `${manual.distanceBefore.toFixed(1)} km` : "—",
          after: autonomous ? `${autonomous.distanceAfter?.toFixed(1) ?? "—"} km` : "—",
          beforeColor: "#ff8800",
          afterColor: "#00ff88",
        },
        {
          label: "DECISION TIME",
          before: manual ? `${(manual.decisionTimeMs / 1000).toFixed(1)}s` : "—",
          after: autonomous ? `${(autonomous.decisionTimeMs / 1000).toFixed(2)}s` : "—",
          beforeColor: "#ffaa00",
          afterColor: "#00ffcc",
        },
        {
          label: "FUEL EFFICIENCY",
          before: manual ? manual.fuelEfficiency : "—",
          after: autonomous ? autonomous.fuelEfficiency : "—",
          beforeColor: "#ff8800",
          afterColor: "#00ff88",
        },
        {
          label: "RISK REDUCTION",
          before: manual ? `${manual.riskReductionPct.toFixed(0)}%` : "—",
          after: autonomous ? `${autonomous.riskReductionPct.toFixed(0)}%` : "—",
          beforeColor: "#ffaa00",
          afterColor: "#00ffcc",
        },
      ].map(row => (
        <div key={row.label} style={{
          display: "grid", gridTemplateColumns: "1fr 1fr",
          borderBottom: "1px solid rgba(255,255,255,0.04)",
        }}>
          <div style={{
            padding: "6px 10px", borderRight: "1px solid rgba(255,255,255,0.06)",
            display: "flex", flexDirection: "column", gap: 2,
          }}>
            <div style={{ fontSize: 8, color: "rgba(150,200,255,0.35)", fontFamily: "'Orbitron', sans-serif", letterSpacing: "1px" }}>{row.label}</div>
            <div style={{ fontSize: 13, fontWeight: "bold", color: row.beforeColor }}>{row.before}</div>
          </div>
          <div style={{ padding: "6px 10px", display: "flex", flexDirection: "column", gap: 2 }}>
            <div style={{ fontSize: 8, color: "rgba(150,200,255,0.35)", fontFamily: "'Orbitron', sans-serif", letterSpacing: "1px" }}>{row.label}</div>
            <div style={{ fontSize: 13, fontWeight: "bold", color: row.afterColor }}>{row.after}</div>
          </div>
        </div>
      ))}

      {/* Verdict */}
      {manual && autonomous && (
        <div style={{
          padding: "10px 12px",
          background: "rgba(0,220,150,0.06)",
          borderTop: "1px solid rgba(0,220,150,0.15)",
          textAlign: "center",
        }}>
          <div style={{ fontFamily: "'Orbitron', sans-serif", fontSize: 10, color: "#00ffaa", letterSpacing: "2px", fontWeight: 700 }}>
            AUTONOMOUS {((autonomous.riskReductionPct / Math.max(1, manual.riskReductionPct) - 1) * 100).toFixed(0)}% MORE EFFECTIVE
          </div>
          <div style={{ fontSize: 10, color: "rgba(150,200,255,0.5)", marginTop: 4, fontFamily: "'Share Tech Mono', monospace" }}>
            {((manual.decisionTimeMs - autonomous.decisionTimeMs) / 1000).toFixed(1)}s faster · {(autonomous.riskReductionPct - manual.riskReductionPct).toFixed(0)}% better risk reduction
          </div>
        </div>
      )}
    </div>
  )
}

// ── Decision Explanation ──────────────────────────────────────────────────────
function DecisionExplanation({ plan }: { plan: AutonomousPlan }) {
  return (
    <div style={{
      animation: "mode-slide-in 0.35s ease",
      padding: "10px 12px",
      background: "rgba(0,220,150,0.05)",
      border: "1px solid rgba(0,220,150,0.2)",
      borderLeft: "3px solid rgba(0,220,150,0.5)",
      borderRadius: 4,
      marginBottom: 8,
    }}>
      <SectionHeader color="#00ffaa">⚡ WHY THIS ACTION</SectionHeader>
      <div style={{ fontSize: 11, color: "#c8e8ff", lineHeight: 1.65, marginBottom: 8 }}>
        {plan.explanation}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, marginTop: 8 }}>
        {[
          { label: "RISK REDUCTION", value: `${plan.riskReductionPct.toFixed(0)}%`, color: "#00ffcc" },
          { label: "FUEL ESTIMATE", value: plan.fuelEstimate, color: plan.fuelEstimate === "Low" ? "#00ff88" : plan.fuelEstimate === "Medium" ? "#ffaa00" : "#ff4444" },
          { label: "CONFIDENCE", value: `${plan.confidence.toFixed(0)}%`, color: "#00ccff" },
        ].map(item => (
          <div key={item.label} style={{ textAlign: "center", padding: "6px", background: "rgba(0,0,0,0.3)", borderRadius: 3 }}>
            <div style={{ fontSize: 8, color: "rgba(150,200,255,0.4)", fontFamily: "'Orbitron', sans-serif", letterSpacing: "1px", marginBottom: 3 }}>{item.label}</div>
            <div style={{ fontSize: 13, fontWeight: "bold", color: item.color }}>{item.value}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────────────────────────
export function ModeControlPanel({
  conjunctions, selectedSat, onExecuteManeuver, onRunDemoScenario, globalRisk
}: Props) {
  injectStyles()

  const [mode, setMode] = useState<OperationalMode>("manual")
  const [manualState, setManualState] = useState<ManualState>(createManualState())
  const [autoState, setAutoState] = useState<AutonomousState>(createAutonomousState())
  const [compState, setCompState] = useState<ComparisonState>(createComparisonState())
  const [demoPhase, setDemoPhase] = useState<"idle" | "running" | "done">("idle")
  const [activePlanId, setActivePlanId] = useState<string | null>(null)
  const [executing, setExecuting] = useState(false)
  const [showComparison, setShowComparison] = useState(false)
  const [manualDelayActive, setManualDelayActive] = useState(false)
  const [manualDelayMs, setManualDelayMs] = useState(0)
  const delayIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // Sync high-risk conjunctions into the current mode's state
  useEffect(() => {
    const highRisk = conjunctions.filter(c => c.risk === "high" || c.risk === "medium")
    if (highRisk.length === 0) return

    const top = highRisk[0]
    const riskScore = top.risk === "high" ? 72 + Math.random() * 18 : 38 + Math.random() * 20
    const distKm = parseFloat((top.distance / 1000).toFixed(1)) || 0.8
    const tca = 15 + Math.floor(Math.random() * 40)
    const satName = top.satA
    const altKm = selectedSat?.alt ?? 550

    if (mode === "manual") {
      setManualState(prev => addManualAlert(prev, satName, riskScore, distKm, tca))
    } else {
      setAutoState(prev => addPlanIfNew(prev, satName, riskScore, distKm, tca, altKm))
    }
  }, [conjunctions, mode, selectedSat])

  // Manual mode: start delay counter when alert appears
  useEffect(() => {
    const pending = manualState.pendingAlerts.filter(a => !a.resolved)
    if (mode === "manual" && pending.length > 0 && !manualDelayActive) {
      setManualDelayActive(true)
      setManualDelayMs(0)
      delayIntervalRef.current = setInterval(() => {
        setManualDelayMs(prev => prev + 100)
      }, 100)
    }
    if (pending.length === 0 && manualDelayActive) {
      setManualDelayActive(false)
      if (delayIntervalRef.current) clearInterval(delayIntervalRef.current)
    }
    return () => { if (delayIntervalRef.current) clearInterval(delayIntervalRef.current) }
  }, [manualState.pendingAlerts, mode, manualDelayActive])

  const handleModeSwitch = useCallback((newMode: OperationalMode) => {
    setMode(newMode)
    if (newMode === "autonomous") {
      // When switching to auto, feed existing alerts into auto engine
      const pending = manualState.pendingAlerts.filter(a => !a.resolved)
      if (pending.length > 0) {
        const alert = pending[0]
        setAutoState(prev =>
          addPlanIfNew(prev, alert.satName, alert.riskScore, alert.distanceKm,
            alert.timeToImpactMin, selectedSat?.alt ?? 550)
        )
      }
    }
  }, [manualState.pendingAlerts, selectedSat])

  const handleManualApply = useCallback((satName: string) => {
    const alert = manualState.pendingAlerts.find(a => a.satName === satName && !a.resolved)
    if (!alert || !manualState.selectedAction) return

    const { newState, maneuver } = applyManualManeuver(
      manualState, satName, alert.riskScore, alert.distanceKm
    )
    setManualState(newState)

    // Record comparison snapshot
    const snap = buildComparisonFromManual(
      satName, alert.riskScore, alert.distanceKm, alert.timeToImpactMin,
      maneuver.decisionTimeMs, maneuver.altChangedKm
    )
    setCompState(prev => recordSnapshot(prev, snap))
    setShowComparison(true)

    // Trigger 3D effect
    onExecuteManeuver(satName, maneuver.altChangedKm, "manual")
  }, [manualState, onExecuteManeuver])

  const handleAutoExecute = useCallback(async (planId: string) => {
    const plan = autoState.plans.find(p => p.id === planId)
    if (!plan) return

    setExecuting(true)
    setActivePlanId(planId)

    // Simulate the fast autonomous reaction
    await new Promise(r => setTimeout(r, plan.executionTimeMs))

    const { newState, plan: executed } = executePlan(
      autoState, planId, plan.riskBefore, plan.distanceBefore
    )
    setAutoState(newState)

    if (executed) {
      const snap = buildComparisonFromAuto(
        executed.satName, executed.riskBefore, executed.distanceBefore,
        executed.timeToImpactMin, executed.executionTimeMs,
        executed.recommendedAltChange, executed.deltaV, executed.burnDirection
      )
      setCompState(prev => recordSnapshot(prev, snap))
      setShowComparison(true)
      onExecuteManeuver(executed.satName, executed.recommendedAltChange, "autonomous")
    }

    setExecuting(false)
  }, [autoState, onExecuteManeuver])

  const handleDemoScenario = useCallback(() => {
    setDemoPhase("running")
    const demoSat = DEMO_SATS[0]

    // Inject demo alert
    if (mode === "manual") {
      setManualState(prev =>
        addManualAlert(prev, demoSat.name, demoSat.risk, demoSat.distance, demoSat.tca)
      )
    } else {
      setAutoState(prev =>
        addPlanIfNew(prev, demoSat.name, demoSat.risk, demoSat.distance, demoSat.tca, demoSat.alt)
      )
    }

    onRunDemoScenario()
    setTimeout(() => setDemoPhase("done"), 30000)
  }, [mode, onRunDemoScenario])

  const manualStats = getManualStats(manualState)
  const autoStats = getAutonomousStats(autoState)
  const pendingAlerts = manualState.pendingAlerts.filter(a => !a.resolved)
  const pendingPlans = autoState.plans.filter(p => !p.executed)
  const isManual = mode === "manual"

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>

      {/* ── Mode Toggle ──────────────────────────────────────────────────────── */}
      <ModeToggle mode={mode} onChange={handleModeSwitch} />

      {/* ── Demo Scenario Button ─────────────────────────────────────────────── */}
      <button
        onClick={handleDemoScenario}
        style={{
          padding: "10px",
          background: demoPhase === "running"
            ? "rgba(255,220,0,0.1)"
            : "rgba(0,100,200,0.1)",
          border: `1px solid ${demoPhase === "running" ? "rgba(255,220,0,0.5)" : "rgba(0,180,255,0.3)"}`,
          borderRadius: 4,
          color: demoPhase === "running" ? "#ffdd00" : "#00ccff",
          fontFamily: "'Share Tech Mono', monospace",
          fontSize: 11,
          letterSpacing: "1.5px",
          cursor: demoPhase === "running" ? "wait" : "pointer",
          textTransform: "uppercase",
          transition: "all 0.3s",
          animation: demoPhase === "running" ? "auto-scan 1.5s infinite" : undefined,
        }}>
        {demoPhase === "idle" && "▶ RUN DEMO SCENARIO"}
        {demoPhase === "running" && "⟳ DEMO ACTIVE — RESPOND NOW"}
        {demoPhase === "done" && "✓ DEMO COMPLETE — RUN AGAIN"}
      </button>

      {/* ── Mode-specific content ─────────────────────────────────────────────── */}
      {isManual ? (
        // ───────── MANUAL MODE ─────────────────────────────────────────────────
        <div style={{ animation: "mode-slide-in 0.3s ease" }}>
          <SectionHeader color="#ffaa00">⚠ MANUAL CONTROL MODE</SectionHeader>

          <div style={{
            padding: "8px 10px",
            background: "rgba(255,140,0,0.06)",
            border: "1px solid rgba(255,140,0,0.2)",
            borderRadius: 4,
            fontSize: 10,
            color: "rgba(200,220,255,0.6)",
            lineHeight: 1.6,
            marginBottom: 10,
          }}>
            You must review each alert and manually apply a maneuver. System provides data only — no auto-action.
          </div>

          {/* Decision timer when alert is active */}
          {pendingAlerts.length > 0 && (
            <div style={{
              padding: "6px 10px",
              background: "rgba(255,34,0,0.08)",
              border: "1px solid rgba(255,34,0,0.25)",
              borderRadius: 3,
              marginBottom: 10,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}>
              <span style={{ fontSize: 9, color: "rgba(255,120,80,0.8)", fontFamily: "'Orbitron', sans-serif", letterSpacing: "1.5px" }}>
                DECISION TIMER
              </span>
              <span style={{
                fontSize: 14,
                fontWeight: "bold",
                color: manualDelayMs > 8000 ? "#ff2200" : manualDelayMs > 4000 ? "#ffaa00" : "#ffff44",
                fontFamily: "'Orbitron', sans-serif",
              }}>
                {(manualDelayMs / 1000).toFixed(1)}s
              </span>
            </div>
          )}

          {/* Active alerts */}
          {pendingAlerts.length === 0 ? (
            <div style={{ textAlign: "center", padding: "16px 0", color: "rgba(150,200,255,0.3)", fontSize: 11 }}>
              <div style={{ fontSize: 20, marginBottom: 6 }}>🔍</div>
              Monitoring... No active alerts requiring action.
            </div>
          ) : pendingAlerts.map(alert => (
            <div key={alert.id} style={{
              padding: "12px",
              background: "rgba(255,34,0,0.08)",
              border: "1px solid rgba(255,34,0,0.35)",
              borderRadius: 4,
              marginBottom: 8,
              animation: "risk-pulse-red 1.5s infinite",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontFamily: "'Orbitron', sans-serif", fontSize: 9, color: "#ff4422", letterSpacing: "1.5px" }}>
                  ⚠ COLLISION ALERT
                </span>
                <span style={{ fontSize: 9, color: "rgba(255,100,50,0.6)" }}>{alert.satName.slice(0, 18)}</span>
              </div>

              <StatRow label="RISK SCORE" value={`${alert.riskScore.toFixed(0)}%`} valueColor={riskColor(alert.riskScore)} />
              <StatRow label="SEPARATION" value={`${alert.distanceKm.toFixed(1)} km`} valueColor="#ff8800" />
              <StatRow label="TIME TO IMPACT" value={`T-${alert.timeToImpactMin}min`} valueColor="#ffaa00" />

              {/* Human must choose action */}
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 9, color: "rgba(150,200,255,0.5)", fontFamily: "'Orbitron', sans-serif", letterSpacing: "1px", marginBottom: 6 }}>
                  SELECT MANEUVER:
                </div>
                <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                  <button
                    onClick={() => setManualState(prev => selectManualAction(prev, "increase"))}
                    style={{
                      flex: 1, padding: "8px",
                      background: manualState.selectedAction === "increase" ? "rgba(0,200,255,0.15)" : "rgba(0,0,0,0.3)",
                      border: `1px solid ${manualState.selectedAction === "increase" ? "rgba(0,200,255,0.5)" : "rgba(0,180,255,0.2)"}`,
                      borderRadius: 3, color: manualState.selectedAction === "increase" ? "#00ccff" : "rgba(150,200,255,0.4)",
                      fontFamily: "'Share Tech Mono', monospace", fontSize: 10, cursor: "pointer",
                      transition: "all 0.2s", letterSpacing: "1px",
                    }}>
                    ↑ RAISE ORBIT
                  </button>
                  <button
                    onClick={() => setManualState(prev => selectManualAction(prev, "decrease"))}
                    style={{
                      flex: 1, padding: "8px",
                      background: manualState.selectedAction === "decrease" ? "rgba(255,140,0,0.12)" : "rgba(0,0,0,0.3)",
                      border: `1px solid ${manualState.selectedAction === "decrease" ? "rgba(255,140,0,0.5)" : "rgba(0,180,255,0.2)"}`,
                      borderRadius: 3, color: manualState.selectedAction === "decrease" ? "#ffaa00" : "rgba(150,200,255,0.4)",
                      fontFamily: "'Share Tech Mono', monospace", fontSize: 10, cursor: "pointer",
                      transition: "all 0.2s", letterSpacing: "1px",
                    }}>
                    ↓ LOWER ORBIT
                  </button>
                </div>
                <button
                  onClick={() => handleManualApply(alert.satName)}
                  disabled={!manualState.selectedAction}
                  style={{
                    width: "100%", padding: "10px",
                    background: manualState.selectedAction ? "rgba(255,140,0,0.15)" : "rgba(0,0,0,0.2)",
                    border: `1px solid ${manualState.selectedAction ? "rgba(255,140,0,0.5)" : "rgba(100,100,100,0.2)"}`,
                    borderRadius: 3,
                    color: manualState.selectedAction ? "#ffaa00" : "rgba(150,200,255,0.2)",
                    fontFamily: "'Share Tech Mono', monospace", fontSize: 11, letterSpacing: "2px",
                    cursor: manualState.selectedAction ? "pointer" : "not-allowed",
                    transition: "all 0.3s", textTransform: "uppercase",
                  }}>
                  {manualState.selectedAction ? "✓ APPLY MANEUVER" : "⚠ SELECT ACTION FIRST"}
                </button>
              </div>
            </div>
          ))}

          {/* Manual performance stats */}
          {manualStats.totalManeuvers > 0 && (
            <div style={{ padding: "8px 10px", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,140,0,0.15)", borderRadius: 4, marginTop: 6 }}>
              <SectionHeader color="rgba(255,140,0,0.6)">MANUAL PERFORMANCE</SectionHeader>
              <StatRow label="MANEUVERS APPLIED" value={String(manualStats.totalManeuvers)} />
              <StatRow label="AVG DECISION TIME" value={`${(manualStats.avgDecisionMs / 1000).toFixed(1)}s`} valueColor="#ffaa00" />
              <StatRow label="AVG RISK REDUCTION" value={`${(manualStats.avgRiskReduction * 100).toFixed(0)}%`} valueColor="#ffcc00" />
            </div>
          )}
        </div>
      ) : (
        // ───────── AUTONOMOUS MODE ──────────────────────────────────────────────
        <div style={{ animation: "mode-slide-in 0.3s ease" }}>
          <SectionHeader color="#00ffaa">⚡ AUTONOMOUS MODE</SectionHeader>

          {/* Scanning indicator */}
          <div style={{
            padding: "8px 12px",
            background: "rgba(0,220,150,0.06)",
            border: "1px solid rgba(0,220,150,0.2)",
            borderRadius: 4,
            marginBottom: 10,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}>
            <span style={{ fontSize: 8, animation: "auto-scan 1.2s infinite", color: "#00ff88" }}>●</span>
            <span style={{ fontSize: 10, color: "rgba(0,220,150,0.8)", fontFamily: "'Share Tech Mono', monospace", letterSpacing: "1px" }}>
              SENTINEL-AI SCANNING — AUTONOMOUS RESPONSE ACTIVE
            </span>
          </div>

          {/* Active plans */}
          {pendingPlans.length === 0 && autoState.plans.filter(p => p.executed).length === 0 ? (
            <div style={{ textAlign: "center", padding: "16px 0", color: "rgba(150,200,255,0.3)", fontSize: 11 }}>
              <div style={{ fontSize: 20, marginBottom: 6 }}>⚡</div>
              System scanning... Awaiting high-risk detection.
            </div>
          ) : null}

          {/* Pending plans — require one click to execute */}
          {pendingPlans.map(plan => (
            <div key={plan.id} style={{
              padding: "12px",
              background: "rgba(0,220,150,0.06)",
              border: "1px solid rgba(0,220,150,0.3)",
              borderRadius: 4,
              marginBottom: 8,
              animation: "risk-pulse-green 2s infinite",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontFamily: "'Orbitron', sans-serif", fontSize: 9, color: "#00ffaa", letterSpacing: "1.5px" }}>
                  ⚡ AUTO PLAN READY
                </span>
                <span style={{ fontSize: 9, color: "rgba(0,220,150,0.6)" }}>{plan.satName.slice(0, 16)}</span>
              </div>

              <StatRow label="RISK DETECTED" value={`${plan.riskBefore.toFixed(0)}%`} valueColor={riskColor(plan.riskBefore)} />
              <StatRow label="SEPARATION" value={`${plan.distanceBefore.toFixed(1)} km`} valueColor="#ff8800" />
              <StatRow label="RECOMMENDED ΔV" value={`${plan.deltaV} m/s ${plan.burnDirection}`} valueColor="#00ccff" />
              <StatRow label="ALT CHANGE" value={`+${plan.recommendedAltChange} km`} valueColor="#00ffcc" />

              <DecisionExplanation plan={plan} />

              <button
                onClick={() => handleAutoExecute(plan.id)}
                disabled={executing}
                style={{
                  width: "100%", padding: "12px",
                  background: executing ? "rgba(0,220,150,0.06)" : "rgba(0,220,150,0.18)",
                  border: `2px solid ${executing ? "rgba(0,220,150,0.3)" : "rgba(0,220,150,0.6)"}`,
                  borderRadius: 4,
                  color: executing ? "rgba(0,220,150,0.5)" : "#00ffaa",
                  fontFamily: "'Orbitron', sans-serif", fontSize: 11, letterSpacing: "3px",
                  cursor: executing ? "wait" : "pointer",
                  transition: "all 0.3s",
                  boxShadow: executing ? "none" : "0 0 16px rgba(0,220,150,0.25)",
                  textTransform: "uppercase",
                }}>
                {executing && activePlanId === plan.id ? "⟳ EXECUTING..." : "⚡ EXECUTE AUTONOMOUS PLAN"}
              </button>

              {executing && activePlanId === plan.id && (
                <div style={{ marginTop: 6, height: 3, background: "rgba(0,220,150,0.1)", borderRadius: 2, overflow: "hidden" }}>
                  <div style={{ height: "100%", background: "#00ffaa", animation: "auto-execute 0.5s ease forwards", transformOrigin: "left" }} />
                </div>
              )}
            </div>
          ))}

          {/* Executed plans */}
          {autoState.plans.filter(p => p.executed).map(plan => (
            <div key={plan.id} style={{
              padding: "10px 12px",
              background: "rgba(0,0,0,0.3)",
              border: "1px solid rgba(0,220,150,0.15)",
              borderRadius: 4,
              marginBottom: 6,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontFamily: "'Orbitron', sans-serif", fontSize: 9, color: "#00ff88", letterSpacing: "1.5px" }}>
                  ✓ EXECUTED
                </span>
                <span style={{ fontSize: 9, color: "rgba(0,220,150,0.5)" }}>{plan.satName.slice(0, 18)}</span>
              </div>
              <div style={{ display: "flex", gap: 16, fontSize: 10 }}>
                <span>Risk: <span style={{ color: "#ff4400" }}>{plan.riskBefore.toFixed(0)}%</span> → <span style={{ color: "#00ff88" }}>{plan.riskAfter?.toFixed(1)}%</span></span>
                <span>Dist: <span style={{ color: "#ffaa00" }}>{plan.distanceBefore.toFixed(1)}</span> → <span style={{ color: "#00ffcc" }}>{plan.distanceAfter?.toFixed(1)} km</span></span>
              </div>
              <div style={{ marginTop: 4, fontSize: 9, color: "rgba(0,220,150,0.5)" }}>
                Reaction time: {plan.executionTimeMs.toFixed(0)}ms · Risk reduced {plan.riskReductionPct.toFixed(0)}%
              </div>
            </div>
          ))}

          {/* Autonomous performance stats */}
          {autoStats.executed > 0 && (
            <div style={{ padding: "8px 10px", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(0,220,150,0.15)", borderRadius: 4, marginTop: 6 }}>
              <SectionHeader color="rgba(0,220,150,0.6)">AUTONOMOUS PERFORMANCE</SectionHeader>
              <StatRow label="PLANS EXECUTED" value={String(autoStats.executed)} />
              <StatRow label="REACTION TIME" value={`${autoStats.reactionSpeedMs}ms`} valueColor="#00ffcc" />
              <StatRow label="AVG RISK REDUCTION" value={`${autoStats.avgRiskReduction.toFixed(1)}%`} valueColor="#00ff88" />
              <StatRow label="TIME SAVED vs HUMAN" value={`${autoStats.timeSavedSec.toFixed(1)}s`} valueColor="#00ffaa" />
            </div>
          )}
        </div>
      )}

      {/* ── BEFORE/AFTER Comparison Panel ────────────────────────────────────── */}
      {showComparison && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
            <span style={{ fontFamily: "'Orbitron', sans-serif", fontSize: 9, color: "#00ccff", letterSpacing: "2px" }}>
              COMPARISON REPORT
            </span>
            <button onClick={() => setShowComparison(false)} style={{ background: "none", border: "none", color: "rgba(150,200,255,0.4)", cursor: "pointer", fontSize: 12 }}>✕</button>
          </div>
          <ComparisonPanel compState={compState} />
        </div>
      )}

      {/* ── Mode Effectiveness Summary ─────────────────────────────────────────── */}
      <div style={{
        padding: "8px 12px",
        background: "rgba(0,0,0,0.3)",
        border: "1px solid rgba(0,180,255,0.1)",
        borderRadius: 4,
        fontSize: 10,
        color: "rgba(150,200,255,0.4)",
        lineHeight: 1.6,
        fontFamily: "'Share Tech Mono', monospace",
      }}>
        <div style={{ color: isManual ? "#ffaa00" : "#00ffaa", marginBottom: 3, fontFamily: "'Orbitron', sans-serif", fontSize: 8, letterSpacing: "1.5px" }}>
          {isManual ? "⚠ MANUAL MODE ACTIVE" : "⚡ AUTONOMOUS MODE ACTIVE"}
        </div>
        {isManual
          ? "Human operator reviews alerts and manually selects maneuvers. Avg decision: ~12s. Risk reduction: ~45%."
          : "AI evaluates 1,247+ trajectories per threat in <0.5s. Executes optimal burn automatically. Risk reduction: ~75%."}
      </div>
    </div>
  )
}
