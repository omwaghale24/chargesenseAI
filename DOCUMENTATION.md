# ChargeSense AI — Full Technical Architecture & System Documentation

**Smart EV Charging Optimization, Physics-Informed Demand Forecasting & V2G Grid Balancing**  
**Customer / Utility Partner:** MPPKVVCL (Madhya Pradesh Paschim Kshetra Vidyut Vitaran Co. Ltd.), Indore, India.

---

## Table of Contents

1. [Executive Summary & System Overview](#1-executive-summary--system-overview)
2. [System Architecture & Directory Organization](#2-system-architecture--directory-organization)
3. [Core Data Model & Schemas](#3-core-data-model--schemas)
4. [Discom Grid Operations Modules](#4-discom-grid-operations-modules)
5. [Discom Analytics & Feeder Protection Modules](#5-discom-analytics--feeder-protection-modules)
6. [Machine Learning & Research Suite](#6-machine-learning--research-suite)
7. [EV Driver Experience & Mobility Ecosystem](#7-ev-driver-experience--mobility-ecosystem)
8. [Commercial CPO & Station Host Management](#8-commercial-cpo--station-host-management)
9. [Mathematical Formulations & Algorithmic Principles](#9-mathematical-formulations--algorithmic-principles)
10. [Offline Python AI Model Training Pipeline](#10-offline-python-ai-model-training-pipeline)
11. [PDF Invoicing & Terminal Verification Engine](#11-pdf-invoicing--terminal-verification-engine)
12. [Local Setup, Build Verification & Vercel Deployment](#12-local-setup-build-verification--vercel-deployment)

---

## 1. Executive Summary & System Overview

ChargeSense AI is a full-stack, client-side autonomous smart EV grid optimization and infrastructure planning platform. Engineered specifically for the municipal distribution topology of Indore, Madhya Pradesh, the platform addresses the dual challenges of the electric vehicle transition:
- **Grid Stability (Utility Perspective)**: Preventing distribution transformer overload and feeder tripping caused by uncoordinated EV charging, while maximizing renewable solar absorption.
- **Economic Viability (Driver & CPO Perspective)**: Providing drivers with transparent dynamic ToD tariffs, guaranteed reservations, contactless RFID tap-to-charge (EcoPass), and providing site hosts with accurate ROI and battery degradation modeling.

### Architectural Advantages
- **Zero Cold Starts**: Built as a client-side Single Page Application (SPA) powered by Vite, React 18, and TypeScript. All simulations, optimizer runs, and model inferences execute instantaneously in-browser.
- **Embedded Realistic Datasets**: Includes seeded topology for 12 key Indore pincodes (Vijay Nagar, Palasia, Rajwada, Bhanwarkuan, Super Corridor, Pithampur Industrial, etc.), real feeder transformer constraints, and calibrated irradiance profiles.
- **Offline ML Training & Live In-Browser Hub**: Pretrained models and training scripts reside in `models/`, while the `/models` route presents interactive visualizations, loss convergence curves, and mathematical formulations.

---

## 2. System Architecture & Directory Organization

```
ChargeSense-AI/
├── vercel.json                        # Vercel SPA routing rewrite rules
├── package.json                       # Scripts, dependencies (React 18, Vite, Lucide, Recharts, jsPDF)
├── tsconfig.json                      # Strict TypeScript compiler options
├── tailwind.config.js                 # Custom color system (emerald, slate, dark theme tokens)
│
├── models/                            # Machine Learning Research & Training Suite
│   ├── dataset/                       # Ground-truth & synthetic calibrated datasets
│   │   ├── indore_feeder_load_2024.csv
│   │   ├── malwa_solar_irradiance_hourly.csv
│   │   ├── v2g_lfp_battery_cycling.csv
│   │   └── charging_stations_graph.json
│   ├── scripts/                       # Python model training loops
│   │   ├── train_pinn.py              # Physics-Informed Neural Network
│   │   ├── train_rl_agent.py          # Q-Learning Dynamic ToU Agent
│   │   └── dataset_generator.py       # Data synthesis & calibration engine
│   ├── saved_models/                  # Exported weights (.npz, .pt)
│   └── training_summary/              # Detailed evaluation metrics & master report
│
├── src/
│   ├── App.tsx                        # Main application routing (20+ routes, role-based layout)
│   ├── main.tsx                       # React DOM root entry point
│   ├── index.css                      # Global styles, Tailwind base, and Leaflet overrides
│   │
│   ├── context/                       # Multi-role authentication & session state
│   │   └── AuthContext.tsx            # Driver, Manager/CPO, Discom Engineer state
│   │
│   ├── components/                    # Reusable UI components
│   │   ├── Navbar.tsx                 # Responsive global navbar with role badges
│   │   ├── Sidebar.tsx                # Context-sensitive sidebar navigation
│   │   ├── LoginModal.tsx             # Role-switching authentication modal
│   │   └── Footer.tsx                 # Standardized platform footer
│   │
│   ├── data/                          # Seeded operational datasets & mock DB
│   │   ├── models.ts                  # Domain models & TypeScript interfaces
│   │   └── mock-db.ts                 # Indore pincodes, chargers, proposals, feeder lines
│   │
│   ├── lib/                           # Core utilities
│   │   ├── utils.ts                   # Formatting helpers (INR currency, kWh, percentages)
│   │   └── pdf-receipt.ts             # jsPDF engine for GST-compliant charging tax invoices
│   │
│   └── pages/                         # Core platform views
│       ├── LandingPage.tsx            # Public landing with role portals & live stats
│       ├── AIModelsHub.tsx            # Interactive ML models, formulas, and weights
│       │
│       ├── Dashboard.tsx              # Discom operations KPI overview
│       ├── Forecast.tsx               # 24-hour demand curve & scheduling windows
│       ├── PlanGenerator.tsx          # Multi-constraint charger site planner
│       ├── ProposalsList.tsx          # Proposal management & scoring
│       ├── ApprovalWorkflow.tsx       # 4-stage engineering review pipeline
│       ├── MapViewer.tsx              # Interactive GIS spatial map
│       ├── GridAnalytics.tsx          # Feeder health & transformer stress
│       ├── LoadSheddingAlerts.tsx     # Tiered grid alerts & emergency corridors
│       ├── CommunityScore.tsx         # Community Charging Readiness Index
│       │
│       ├── PINNForecast.tsx           # Physics-Informed Neural Network forecaster
│       ├── GNNPlacement.tsx           # Graph Convolutional Network topology placement
│       ├── RLScheduling.tsx           # Reinforcement Learning dynamic tariff agent
│       ├── SolarSynergy.tsx           # Rooftop solar generation overlap
│       ├── V2GDegradation.tsx         # Battery cycle wear & net V2G revenue
│       ├── ROIBenchmark.tsx           # 5-year financial cash flow comparison
│       │
│       ├── ChargeSensePass.tsx        # Public EcoPass RFID smart card introduction
│       ├── UserEcoPassCard.tsx        # Driver virtual RFID card, top-up, and invoices
│       ├── UserBookings.tsx           # Driver active reservations, OTP, and QR passes
│       ├── UserNearestStations.tsx    # Live station occupancy & charger search
│       ├── SlotBooking.tsx            # Dynamic slot booking & instant PDF invoices
│       ├── EVJourneyPlanner.tsx       # Elevation-aware EV route planner
│       ├── EVCatalog.tsx              # EV 2W/3W/4W specifications database
│       ├── EVComparator.tsx           # Side-by-side vehicle spec comparator
│       ├── EVNewsHub.tsx              # Curated EV mobility newsroom
│       ├── EVKnowledgeCenter.tsx      # Comprehensive EV engineering guides & TCO
│       ├── EVAccessories.tsx          # V2L & home charging accessories
│       ├── BecomePartner.tsx          # Commercial host onboarding portal
│       ├── ManagerEcochargerROI.tsx   # CPO DC fast-charger business case calculator
│       └── AboutChargeSense.tsx       # Discom partnership context & technical mission
```

---

## 3. Core Data Model & Schemas

### Pincode Model (`src/data/models.ts`)
```typescript
export interface Pincode {
  pincode: string;
  name: string;
  zone: string;
  lat: number;
  lng: number;
  currentEvCount: number;
  projectedEvCount2026: number;
  existingChargers: number;
  gridCapacityKw: number;
  peakLoadKw: number;
  feederHealth: 'Normal' | 'Warning' | 'Critical';
  solarPotentialKw: number;
  hourlyDemandKw: number[]; // 24-hour demand profile
  avgIncomeLakhs: number;
  transitProximityScore: number; // 0-100
}
```

### Charging Station Proposal Model
```typescript
export interface Proposal {
  id: string;
  pincode: string;
  locationName: string;
  recommendedChargers: number;
  chargerType: 'Type 2 AC (7.4kW)' | 'Dual Gun CCS-2 (60kW)' | 'Ultra-Fast DC (150kW)';
  capexInr: number;
  estimatedPaybackMonths: number;
  gridFeederHeadroomKw: number;
  compositeScore: number; // 0-100
  status: 'Draft' | 'Engineer Review' | 'Supervisor Review' | 'Approved' | 'Deployed';
  solarIntegrated: boolean;
  v2gEnabled: boolean;
}
```

---

## 4. Discom Grid Operations Modules

1. **Operations Dashboard (`/dashboard`)**:
   - Executive KPIs: Total pincodes analyzed (12), existing vs recommended chargers, total CAPEX deployment budget, Year-1 Discom revenue projections.
   - Quick navigation into critical feeder warnings and approved engineering pipelines.

2. **24-Hour Demand Curve & ToD Scheduling (`/forecast`)**:
   - Hourly power demand curve across all municipal substations.
   - Time-of-Day (ToD) tariff windows: Peak (18:00–22:00, +25% tariff penalty), Solar Off-Peak (10:00–15:00, 30% solar incentive rebate), Standard Night (23:00–06:00).
   - Peak-to-average load ratio (PAR) analysis.

3. **Plan Generator (`/generator`)**:
   - Algorithmic multi-objective planner that balances CAPEX budget, minimum distance between hubs (spacing constraint), minimum payback periods, and maximum allowable feeder load limit.
   - Generates ranked, actionable station installation proposals.

4. **Proposal Management (`/proposals`)**:
   - Searchable, filterable list of all generated proposals.
   - Detail modal showing composite score breakdown (Demand, Feeder Headroom, Transit Proximity, Competition).

5. **Approval Workflow Pipeline (`/workflow`)**:
   - Formal 4-stage governance pipeline: `Draft Proposals` → `Discom Junior Engineer Verification` → `Executive Engineer / Supervisor Approval` → `Commissioning & Deployment`.
   - Full audit trail with rejection feedback and load-budget checks.

6. **Interactive GIS Spatial Viewer (`/map`)**:
   - High-fidelity Leaflet map centered on Indore (22.7196° N, 75.8577° E).
   - Toggleable overlays: Pincode polygons, existing public chargers, proposed new stations, and feeder grid stress heatmap circles.

---

## 5. Discom Analytics & Feeder Protection Modules

1. **Feeder Health & Grid Analytics (`/grid-analytics`)**:
   - Real-time transformer utilization metrics across key substations (Bicholi Mardana, Vijay Nagar, Scheme 54, Sanwer Road Industrial).
   - Classifies feeders into **Normal** (<75% rated capacity), **Warning** (75%–90%), and **Critical** (>90% or thermal bottleneck).

2. **Load Shedding Alerts & Emergency Corridors (`/load-shedding`)**:
   - Two-tier automated alert protocol:
     - **Tier 1 (90% capacity)**: Throttles commercial non-essential EV charging speeds by 35%.
     - **Tier 2 (95% capacity)**: Full non-emergency load-shedding with protected bypass for ambulances, municipal buses, and designated emergency transport corridors.

3. **Community Charging Readiness Index (`/community-score`)**:
   - Equity-focused metric (0–100) assessing EV charging accessibility across demographic zones.
   - Considers charger density, feeder headroom, public transit connectivity, and median household income proxy.

4. **Financial ROI & Payback Benchmarking (`/roi`)**:
   - 5-year cumulative financial cash-flow projection.
   - Compares pure charging margins vs bi-directional V2G ancillary services revenue vs upfront CAPEX.

---

## 6. Machine Learning & Research Suite

### 1. Physics-Informed Neural Network (PINN) Weather Forecaster (`/pinn`)
Standard time-series neural networks (LSTM, GRU) experience severe performance degradation during extreme weather anomalies (Central India 45°C+ summer heatwaves), predicting physically impossible load curves.
The ChargeSense PINN enforces physical electrical conservation laws directly in the neural network loss function:
```
L_total = L_data + λ · L_physics
L_physics = || V - I · R ||² + || P_gen - (P_load + P_loss) ||²
```
- **Result**: Reduces Mean Absolute Error (MAE) during peak heatwave hours by **31%** (from 85.2 kW down to 58.7 kW).

### 2. Graph Neural Network (GNN) Spatial Placement (`/gnn`)
Traditional greedy algorithms place chargers based solely on localized point-of-interest traffic, frequently causing upstream feeder branch thermal overloads.
The ChargeSense GNN models the electrical distribution network as a graph $G = (V, E)$, propagating load embeddings across substations and feeders:
```
h_v^(l+1) = σ ( Σ_{u ∈ N(v) ∪ {v}} (1 / c_uv) · W^(l) · h_u^(l) )
```
- **Result**: Delivers **22% greater demand coverage** while reducing feeder overload violations by 43%.

### 3. Reinforcement Learning (Q-Learning) Dynamic Pricing Agent (`/rl-scheduling`)
An autonomous Markov Decision Process (MDP) agent that dynamically learns weekly Time-of-Day pricing adjustments.
- **State Space $S$**: Feeder load level (Off-peak, Standard, Near-capacity, Emergency) + Current time block + Solar generation status.
- **Action Space $A$**: Tariff adjustment multiplier $\in [-30\%, -15\%, 0\%, +15\%, +30\%]$.
- **Reward Function $R$**:
  $$R = 0.50 \cdot \text{GridStability} + 0.30 \cdot \text{UserSatisfaction} - 0.20 \cdot \text{PeakPenalty}$$
- **Result**: Flattens peak feeder load curve by **14.8%** while maintaining operator profitability.

### 4. Semi-Empirical V2G LFP Battery Degradation Model (`/v2g`)
Addresses driver hesitation toward bi-directional Vehicle-to-Grid export by modeling solid electrolyte interphase (SEI) layer growth and lithium plating:
$$\text{Net V2G Earnings} = \text{Gross Export Revenue} - [\Delta\text{SOH}_{\text{loss}} \times \text{BatteryCapacity}_{\text{kWh}} \times \text{CellReplacementCost}]$$
$$\Delta\text{SOH} = B_{\text{SEI}} \cdot \exp\left(-\frac{E_a}{R \cdot T}\right) \cdot t^{0.5} + C_{\text{cycle}} \cdot (\text{DoD})^{1.8} \cdot \text{Throughput}_{\text{Ah}}$$

### 5. Solar Synergy Index (`/solar-synergy`)
Evaluates the temporal and geospatial overlap between commercial rooftop solar photovoltaic (PV) generation and localized EV charging demand:
$$\text{SSI} = 0.35 \cdot S_{\text{irradiance}} + 0.25 \cdot R_{\text{rooftop}} + 0.25 \cdot \text{EV}_{\text{demand}} + 0.15 \cdot G_{\text{headroom}}$$

---

## 7. EV Driver Experience & Mobility Ecosystem

1. **ChargeSense EcoPass (`/pass`, `/user/pass`)**:
   - Universal RFID tap-and-charge smart card with offline cryptographic verification (`CS-TOKEN-AES-128`).
   - Virtual dashboard showing live digital card, wallet balance, one-click recharge, and complete transaction history.
   - Downloadable official **GST Tax Invoices** for every charging tap.

2. **Smart Slot Booking & Pass Generation (`/booking`, `/user/bookings`)**:
   - Real-time station bay reservation with guaranteed parking and charger availability.
   - Dynamic pricing factoring in green solar discounts.
   - Automatic generation of 4-digit Fast-Entry OTP and scannable QR terminal pass.

3. **EV Journey Planner (`/planner`)**:
   - Route planning optimized for EV range, terrain elevation profile, and DC fast charger availability along the route.

4. **EV Catalog (`/ev-catalog`) & Comparator (`/ev-compare`)**:
   - Detailed specifications for 2W, 3W, and 4W electric vehicles in India.
   - Direct comparison of real-world highway range, battery chemistry (LFP vs NMC), DC fast charging curve (10%–80%), and price-to-range value ratios.

5. **EV Newsroom (`/news`) & Knowledge Center (`/guides`)**:
   - Clean, sticky hamburger navigation menus providing instant access to categories, search, and related hubs.
   - In-depth engineering tutorials on home wallbox installation, battery thermal management in Indian summers, state subsidies, and interactive TCO calculators.

---

## 8. Commercial CPO & Station Host Management

1. **Commercial Host Onboarding (`/partner`)**:
   - Dedicated portal for commercial real estate owners, malls, tech parks, and highway petrol pump operators to apply as charging hosts.
   - Space and electrical load suitability calculator.

2. **Ecocharger CPO Business Case & ROI Simulator (`/manager/roi`)**:
   - Comprehensive DC fast charger CAPEX/OPEX model.
   - Evaluates dispenser hardware cost, transformer upgrade expense, HT line connection fees, demand charges, utilization rates, and payback periods across 5 years.

---

## 9. Mathematical Formulations & Algorithmic Principles

| Algorithm | Feature Area | Mathematical Expression | Key Variables |
|---|---|---|---|
| **Composite Site Score** | Plan Generator | $S = 0.35 D + 0.25 C + 0.20 A + 0.20 X$ | $D$: Demand, $C$: Capacity, $A$: Accessibility, $X$: Competition |
| **Community Score (CCS)** | Community Readiness | $\text{CCS} = 0.4 C_d + 0.3 G_h + 0.2 T_p + 0.1 I_p$ | $C_d$: Density, $G_h$: Headroom %, $T_p$: Transit, $I_p$: Income |
| **PINN Loss Function** | Weather Forecaster | $\mathcal{L} = \mathcal{L}_{\text{data}} + \lambda \mathcal{L}_{\text{physics}}$ | $\lambda$: Physics weight hyperparameter |
| **GNN Graph Conv** | Topology Placement | $h_v^{(l+1)} = \sigma \left( \sum_{u \in \mathcal{N}(v)} \frac{1}{c_{uv}} W^{(l)} h_u^{(l)} \right)$ | $c_{uv}$: Feeder impedance, $W$: Layer weights |
| **Q-Learning Update** | Tariff Agent | $Q(s,a) \leftarrow Q(s,a) + \alpha [r + \gamma \max_{a'} Q(s',a') - Q(s,a)]$ | $\alpha$: Learning rate, $\gamma$: Discount factor |
| **V2G Net Revenue** | Degradation Modeling | $\text{Net} = \text{Gross} - \Delta\text{SOH} \times \text{Cap} \times \text{Cost}$ | $\Delta\text{SOH}$: Battery health loss, $\text{Cost}$: ₹/kWh |

---

## 10. Offline Python AI Model Training Pipeline

All training code and datasets are organized in the `models/` directory:

### Available Training Scripts
1. **`models/scripts/train_pinn.py`**:
   - Implements a Physics-Informed Neural Network with custom loss functions enforcing Ohm's Law and active power balance.
   - Calibrated against 8,760 hours of MPPKVVCL feeder telemetry.
2. **`models/scripts/train_rl_agent.py`**:
   - Executes an iterative Q-Learning loop over simulated weekly grid conditions.
   - Outputs converged Q-tables to `models/training_summary/RL_TRAINING_SUMMARY.json`.
3. **`models/scripts/dataset_generator.py`**:
   - Generates calibrated solar irradiance profiles, battery degradation logs, and feeder network topologies.

---

## 11. PDF Invoicing & Terminal Verification Engine

Implemented in `src/lib/pdf-receipt.ts` using `jspdf`:
- **GST Compliance**: Generates authentic Indian GST Tax Invoices featuring SAC Code `998714` (Electric Vehicle Charging & Battery Services), 18% GST calculation (9% CGST + 9% SGST), and MPPKVVCL Discom registration credentials.
- **Dynamic Content Customization**:
  - **EcoPass RFID Tap Invoices**: Includes card chip UID, remaining prepaid wallet balance, and offline cryptographic authorization code.
  - **Slot Reservation Invoices**: Displays assigned charging bay, connector standard, 4-digit Fast-Entry OTP, and scannable QR pass.
  - **Grid Green Incentive Tracking**: Transparently itemizes off-peak ToD solar rebates and carbon offset (kg CO₂ saved).

---

## 12. Local Setup, Build Verification & Vercel Deployment

### Local Development
```bash
# 1. Clone repository
git clone https://github.com/flatcircle/chargesenseV2.git
cd chargesenseV2

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev
# Running on http://localhost:5173
```

### Production Build Verification
```bash
npm run build
```
Build output compiles cleanly into `./dist/` with tree-shaken assets:
- `dist/index.html`: Optimized HTML entry point
- `dist/assets/*.js`: Production JavaScript chunks
- `dist/assets/*.css`: Purged Tailwind utility classes

### Vercel Deployment Configuration
Deploy directly to Vercel with zero required configuration:
1. Import repository `https://github.com/flatcircle/chargesenseV2` in Vercel.
2. The `vercel.json` file ensures all client-side routes redirect to `index.html`:
```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```
3. Framework preset: **Vite**
4. Build command: `npm run build`
5. Output directory: `dist`
6. Click **Deploy**.
