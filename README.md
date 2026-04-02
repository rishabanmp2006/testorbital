# Orbital Sentinel

**Real-time Space Situational Awareness Dashboard**

A browser-native SSA platform tracking live satellites and debris, featuring AI-powered threat assessment, collision avoidance maneuver planning, Kessler cascade simulation, and launch window analysis.

## Features

- **Live 3D Globe** — Three.js Earth with real TLE data from CelesTrak (14,500+ satellites available)
- **Satellite Slider** — Adjust active satellites from 10 to 2,000 in real time
- **Debris Slider** — Adjust debris objects from 10 to 6,000; toggle between simulated and real CelesTrak debris TLEs
- **SENTINEL-AI** — Gemini 2.5 Flash powered threat narration, conjunction briefings, and chat Q&A
- **Conjunction Detection** — Real-time sat-sat and debris-sat proximity alerts with probability scoring
- **Maneuver Planner** — Physics-based delta-V computation with exportable mission ops card
- **Kessler Cascade Sim** — Simulate chain-reaction debris events threatening Indian GSAT/INSAT assets
- **Launch Window Analyzer** — 24-hour go/no-go analysis for user-defined altitude and inclination
- **Space Weather** — Live Kp index, solar wind, and Bz from NOAA SWPC
- **Eclipse Shadow** — Real-time Earth shadow cone with eclipsed satellite detection

## Quick Start

```bash
npm install
# Add your Gemini API key to .env.local:
echo "GEMINI_API_KEY=your_key_here" > .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Data Sources

| Source | Data |
|--------|------|
| CelesTrak active.txt | Satellite TLEs (14,500+) |
| CelesTrak debris group | Real debris TLEs |
| NOAA SWPC | Space weather (Kp, solar wind) |
| Gemini 2.5 Flash | AI threat assessment |

## Tech Stack

Next.js 14 · Three.js · satellite.js · Google Gemini API · NOAA SWPC API · CelesTrak TLE feeds
