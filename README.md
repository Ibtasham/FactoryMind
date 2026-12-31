<div align="center">

# FactoryMind

### Industrial & Production Engineering Workbench

*Inventory control · MRP · demand forecasting · discrete-event simulation · line balancing · SPC · 3D digital twin — all running in your browser.*

[![Deploy FactoryMind to GitHub Pages](https://github.com/Ibtasham/FactoryMind/actions/workflows/deploy.yml/badge.svg)](https://github.com/Ibtasham/FactoryMind/actions/workflows/deploy.yml)
[![Live App](https://img.shields.io/badge/Live-GitHub%20Pages-0ea5e9)](https://ibtasham.github.io/FactoryMind/)
[![Tests](https://img.shields.io/badge/tests-118%20passing-10b981)](#development--verification)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-WebGL-000000?logo=three.js&logoColor=white)

[**Live demo**](https://ibtasham.github.io/FactoryMind/) · [**Source**](https://github.com/Ibtasham/FactoryMind) · Built by **Md Ibtashamur Rahman**, Industrial & Production Engineering, SUST

<img src="docs/screenshots/home.jpg" alt="FactoryMind home page" width="860" />

</div>

---

## Why this project exists

Most Industrial Engineering coursework stops at formulas on paper. FactoryMind turns those formulas into a working decision-support system: change a lead time, break a machine, or double demand, and watch the **inventory policy, MRP plan, shop-floor simulation, and 3D plant twin** respond together from one shared, validated data model.

It is built to show three things: **correct engineering maths** (every solver is tested against textbook closed forms), **real software craft** (strict TypeScript, pure engines, CI, a11y-minded UI), and **responsible AI** (an assistant that can explain results but never invent numbers or change data without approval).

## Gallery

| | |
| :-: | :-: |
| ![Dashboard](docs/screenshots/dashboard.jpg)<br/>**Operations dashboard**: valuation, stockout early-warning | ![Factory Sim](docs/screenshots/factory-sim.jpg)<br/>**Factory Simulation Lab**: DES, OEE, Monte Carlo |
| ![3D twin](docs/screenshots/digital-twin-3d.jpg)<br/>**3D digital twin** synced to live DES telemetry | ![Scenario Studio](docs/screenshots/scenario-studio.jpg)<br/>**Scenario Studio**: counterfactual what-ifs |
| ![Forecast](docs/screenshots/forecast-lab.jpg)<br/>**Forecast Lab**: 12 models, honest back-tests | ![SPC](docs/screenshots/spc.jpg)<br/>**SPC & Quality**: Shewhart, EWMA, CUSUM, Cp/Cpk |
| ![Assistant](docs/screenshots/decision-assistant.jpg)<br/>**Decision Assistant** with approval gates | ![Research](docs/screenshots/research-lab.jpg)<br/>**Research Lab**: reproducible benchmarks |

<p align="center"><img src="docs/screenshots/mobile-dashboard.jpg" alt="Mobile dashboard" width="260" /><br/><sub>Fully responsive down to 320 px</sub></p>

---

**Made by Md Ibtashamur Rahman**

FactoryMind is a browser-based Industrial & Production Engineering (IPE) decision-support platform built with **React 19, TypeScript, Vite, Tailwind CSS v4, Three.js, and jsPDF**. All mathematical engines execute purely in TypeScript with zero DOM coupling and are verified by automated unit tests (`node --test` via `tsx`).

---

## Project Snapshot

<!-- FACTORYMIND:AUTO-STATUS:START -->
<!-- Updated by scripts/update-readme.ts on push -->

| Item | Status |
| :--- | :--- |
| Live Deployment | [ibtasham.github.io/FactoryMind](https://ibtasham.github.io/FactoryMind/) |
| Engineering Engines | 22 TypeScript solver modules (`src/engine/`) |
| Workbench Modules | 20 interactive views (`src/pages/`) |
| Automated Verification | 118 unit & integration tests across 14 suites |
| Latest Sync | `main` @ `workspace` (2026-11-27) |

<!-- FACTORYMIND:AUTO-STATUS:END -->

---

## Core Engineering Modules

1. **Inventory Control & Policy (`src/engine/ipe.ts`, `src/engine/advisor.ts`)**
   - Classical **Wilson EOQ**, finite-rate **EPQ**, and **Quantity Discount** price-break optimizer.
   - **Reorder Point (ROP) & Safety Stock** with OLS-detrended residual demand variance (`dailyStats`) and fallback $\sigma$ tracking.
   - **ABC / Pareto Classification**, working-capital **Portfolio Advisor**, and **Executive Brief** policy simulator.

2. **Demand Forecasting, Research Lab & Smart Alerts (`src/engine/forecast.ts`, `src/engine/researchBenchmark.ts`, `src/engine/smartAlerts.ts`)**
   - 12-model chronological cross-validation suite: SMA, WMA, SES, Holt Linear, Additive/Multiplicative Holt-Winters, Seasonal Naive, Linear Trend, Croston, SBA, plus Naive and Mean baselines.
   - Reproducible **Research Lab** supporting expanding/rolling origins, zero-leakage causal perturbation checks, scale-free metrics (WAPE, median WAPE, IQR, MASE, sMAPE, zero-adjusted MAPE, Bias), provenance separation, and JSON/Config/Markdown benchmark exports with independent replay verification.
   - Horizon-widened 95% prediction intervals and **Predictive Stockout Smart Alerts** synced across Dashboard, Header Bell Popover, and Store preferences.

3. **Stochastic Simulation, Newsvendor & Queueing (`src/engine/inventory.ts`, `src/engine/prodsim.ts`)**
   - **Monte Carlo $(Q, R)$ Inventory Simulator & Grid Optimizer** supporting multi-order pipeline concurrency, Normal/Poisson/Lognormal/Gamma/Constant demand, stochastic lead times, and high-CV Normal truncation warnings.
   - **Discrete-Event Production Line Simulation (`simulateProductionLine`)** modeling serial workstations, finite inter-station buffers (blocking/starvation), MTBF/MTTR equipment downtime, bottleneck telemetry, and Little's Law ($L = \lambda W$) verification.
   - **Single-Period Newsvendor** and analytical **Queueing Calculators** ($M/M/c$ Erlang-C, $M/M/c/K$ finite capacity, $M/G/1$ Pollaczek–Khinchine).

4. **Multi-Level MRP, Line Balancing & SPC (`src/engine/mrp.ts`, `src/engine/linebal.ts`, `src/engine/ipe.ts`)**
   - Low-level-coded multi-level **MRP explosion** with scheduled receipts (open POs), lot sizing (L4L, FOQ, EOQ, POQ), conservative ceiling lead-time offsetting, and shortage/late-release alerts.
   - **Assembly Line Balancing** comparing 5 solvers (RPW, LCR, Kilbridge & Wester, COMSOAL, and Exact Branch & Bound) with shared workspace persistence.
   - **Statistical Process Control (SPC)**: Shewhart $\bar{X}/R$ charts, Western Electric Rules 1–3, Phase I & Phase II (OOC-excluded) $C_p/C_{pk}/P_p/P_{pk}$, and exact finite-horizon EWMA & CUSUM drift charts.

5. **Interactive 3D Digital Twin & Reports (`src/engine/threeModels.ts`, `src/engine/reports.ts`, `src/engine/pdfReport.ts`)**
   - Code-split **Three.js WebGL 3D Studio** featuring articulated BOM assemblies with exploded view inside project-matched workshop machine bays, plus a **Live Plant & Warehouse Twin** synced to catalog ROP status and DES line bottleneck/queue telemetry.
   - Formula-injection-hardened **CSV**, **Markdown**, and **multi-page jsPDF** operations dossier exports.

6. **Decision Intelligence Assistant & Optional Server-Side Gemini Explanation (`src/engine/decisionAssistant.ts`, `server.ts`)**
   - Pure TypeScript natural-language decision engine backed by validated FactoryMind solvers (`advisor.ts`, `smartAlerts.ts`, `mrp.ts`, `desEngine.ts`, `scenarioStudio.ts`), supporting SKU risk diagnosis, material delay ranking, inventory investment optimization, bottleneck relief analysis, counterfactual what-if scenarios, policy comparisons, and DES explanations.
   - Explicit **User Approval Gates** (field-by-field preview diffs) prevent unapproved mutations to stock balances, policy targets, or simulation settings.
   - Optional server-side **Gemini (`gemini-4-hydrogen`)** narrative synthesis via `server.ts` (`/api/assistant/explain`), strictly grounded on the computed numerical dossier; operates seamlessly in deterministic-only mode whenever `GEMINI_API_KEY` is unconfigured or hosted statically on GitHub Pages.

---

## Architecture

```mermaid
flowchart LR
    UI["React 19 UI<br/>pages + components"] --> Store["Workspace store<br/>localStorage, versioned, corruption-safe"]
    UI --> Engines
    subgraph Engines["Pure TypeScript engines (no DOM)"]
        IPE["EOQ · EPQ · ROP · ABC"]
        FC["Forecast · Research benchmark"]
        MRP["Multi-level MRP"]
        DES["Discrete-event sim · Queueing"]
        LB["Line balancing · SPC"]
        SC["Scenario Studio · Decision Assistant"]
    end
    Engines --> Store
    UI --> Three["Three.js 3D twin<br/>(lazy-loaded)"]
    UI -. optional .-> API["Express / Vercel function<br/>/api/assistant/explain"]
    API -. narrates computed dossier only .-> Gemini["Gemini API"]
```

**Design principles**

- **Engines are pure functions.** No React, no DOM, so each solver is unit-tested in plain Node.
- **One source of truth.** A single versioned store feeds every module, so a stock change shows up in MRP, the simulator, and the 3D twin.
- **AI is a narrator, not a calculator.** The assistant answers from deterministic solvers; Gemini only explains the numbers it is given, and mutations need explicit approval.
- **Heavy code is lazy.** Every page and the Three.js viewport are code-split.

## Deploy

**Vercel (full stack, including the Gemini assistant)**

1. Import the repo in Vercel. `vercel.json` configures the Vite build, the `/api` function, security headers, and asset caching.
2. *(Optional)* add `GEMINI_API_KEY` in **Settings → Environment Variables**. Without it the assistant runs in deterministic-only mode.

**GitHub Pages (static)**: pushing to `main` runs `.github/workflows/deploy.yml` (lint, tests, build, deploy). AI narration is disabled on static hosting by design.

## Development & Verification

> **Note on Data Provenance**: The preloaded 17-SKU electromechanical catalog and synthetic demand series are illustrative engineering demo data designed for exploration and validation. Import your own CSV/JSON catalog in **Inventory** or **Settings** for live operational planning.

```bash
# Install dependencies
bun install

# Start full-stack Express + Vite server (port 3000)
bun run dev

# Run pure TypeScript engine, server & store test suite
bun run test

# Sync the README project snapshot section
bun run readme:update

# Type-check, static-check, run all unit/integration suites & build production bundle
bun run verify
```

---

## Roadmap

- [ ] Persist workspaces to a cloud database with shareable read-only links
- [ ] Multi-plant comparison and CSV/Excel import wizards with column mapping
- [ ] Optimisation add-ons: lot-sizing heuristics (Wagner–Whitin) and job-shop scheduling rules
- [ ] End-to-end browser tests (Playwright) alongside the engine suites

## License

[MIT](LICENSE) © 2026 Md Ibtashamur Rahman

## Contributing

Contributions are welcome. Please read the [contributor guide](CONTRIBUTING.md) before opening a pull request. Bug reports and feature proposals can be submitted using the repository's issue templates.

Every pull request is checked by the [continuous integration workflow](.github/workflows/ci.yml), which runs the type checks, test suite, and production build.

## Security

Please review the [security policy](SECURITY.md) for responsible vulnerability reporting. Do not publish credentials, private datasets, or exploitable vulnerability details in public issues.
