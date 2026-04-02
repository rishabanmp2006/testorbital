"use client"
// ─── ModeToggle.tsx ───────────────────────────────────────────────────────────
// Futuristic toggle switch between Manual and Autonomous mode.

import { useState } from "react"

export type OperationalMode = "manual" | "autonomous"

interface Props {
  mode: OperationalMode
  onChange: (mode: OperationalMode) => void
  disabled?: boolean
}

export function ModeToggle({ mode, onChange, disabled }: Props) {
  const [hovered, setHovered] = useState<OperationalMode | null>(null)
  const isManual = mode === "manual"

  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 6,
      padding: "12px 16px",
      background: "rgba(0,5,20,0.95)",
      border: `1px solid ${isManual ? "rgba(255,140,0,0.5)" : "rgba(0,220,150,0.5)"}`,
      borderRadius: 6,
      transition: "border-color 0.4s ease",
      boxShadow: isManual
        ? "0 0 20px rgba(255,140,0,0.15)"
        : "0 0 20px rgba(0,220,150,0.15)",
    }}>
      <div style={{
        fontFamily: "'Orbitron', sans-serif",
        fontSize: 8,
        letterSpacing: "3px",
        color: "rgba(150,200,255,0.5)",
        marginBottom: 4,
      }}>OPERATION MODE</div>

      <div style={{ display: "flex", gap: 0, borderRadius: 4, overflow: "hidden", border: "1px solid rgba(0,180,255,0.15)" }}>
        {/* Manual button */}
        <button
          onClick={() => !disabled && onChange("manual")}
          onMouseEnter={() => setHovered("manual")}
          onMouseLeave={() => setHovered(null)}
          disabled={disabled}
          style={{
            padding: "8px 16px",
            fontFamily: "'Orbitron', sans-serif",
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "2px",
            cursor: disabled ? "not-allowed" : "pointer",
            border: "none",
            borderRight: "1px solid rgba(0,180,255,0.15)",
            transition: "all 0.3s ease",
            background: isManual
              ? "rgba(255,140,0,0.25)"
              : hovered === "manual"
              ? "rgba(255,140,0,0.08)"
              : "rgba(0,0,0,0.4)",
            color: isManual
              ? "#ffaa00"
              : hovered === "manual"
              ? "rgba(255,170,0,0.6)"
              : "rgba(150,200,255,0.3)",
            boxShadow: isManual ? "inset 0 0 12px rgba(255,140,0,0.2)" : "none",
          }}
        >
          ⚠ MANUAL
        </button>

        {/* Autonomous button */}
        <button
          onClick={() => !disabled && onChange("autonomous")}
          onMouseEnter={() => setHovered("autonomous")}
          onMouseLeave={() => setHovered(null)}
          disabled={disabled}
          style={{
            padding: "8px 16px",
            fontFamily: "'Orbitron', sans-serif",
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "2px",
            cursor: disabled ? "not-allowed" : "pointer",
            border: "none",
            transition: "all 0.3s ease",
            background: !isManual
              ? "rgba(0,220,150,0.2)"
              : hovered === "autonomous"
              ? "rgba(0,220,150,0.07)"
              : "rgba(0,0,0,0.4)",
            color: !isManual
              ? "#00ffaa"
              : hovered === "autonomous"
              ? "rgba(0,220,150,0.5)"
              : "rgba(150,200,255,0.3)",
            boxShadow: !isManual ? "inset 0 0 12px rgba(0,220,150,0.15)" : "none",
          }}
        >
          ⚡ AUTONOMOUS
        </button>
      </div>

      {/* Mode indicator pill */}
      <div style={{
        padding: "3px 14px",
        borderRadius: 20,
        fontSize: 9,
        fontFamily: "'Share Tech Mono', monospace",
        letterSpacing: "1.5px",
        background: isManual ? "rgba(255,140,0,0.12)" : "rgba(0,220,150,0.12)",
        border: `1px solid ${isManual ? "rgba(255,140,0,0.3)" : "rgba(0,220,150,0.3)"}`,
        color: isManual ? "rgba(255,170,80,0.8)" : "rgba(0,220,150,0.8)",
        transition: "all 0.4s ease",
      }}>
        {isManual
          ? "Human decision required"
          : "System operating autonomously"}
      </div>
    </div>
  )
}
