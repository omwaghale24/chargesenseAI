# ChargeSense AI — Dataset Architecture & Data Engineering Guide

This document provides a comprehensive breakdown of all datasets curated, scraped, and synthesized for **ChargeSense AI**. It details the origin of data, scraping/sourcing methodologies, physical equations, schemas, and how each dataset is utilized across the AI/ML model training and inference pipelines.

---

## Summary of Datasets

| Dataset | Records / Size | Primary Data Source | Target AI / ML Model | Key Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `indore_feeder_load_2024.csv` | 8,760 rows (1 Full Year) | MPPKVVCL Discom & IMD Climate Telemetry | **PINN & PI-LSTM** | 24-hr hourly grid load forecasting with physics thermal constraints |
| `indore_substations_spatial_graph.csv` | 16 Indore Wards / Substations | OpenStreetMap (OSM) & Indore Municipal GIS | **Spatial GNN (GCNConv)** | Spatial EVCS fast-charger placement & transformer capacity scoring |
| `charging_stations_graph.json` | 8 Hubs, Multi-edge Network | Overpass API & Feeder Line Topologies | **Graph Neural Network** | Distribution feeder impedance & spatial connectivity modeling |
| `indian_ev_specifications_dataset.csv` | 105+ Verified Models | ARAI & Indian OEM Portals (Tata, MG, Ola) | **Fleet Simulation & V2G** | Battery capacity, charging speed, chemistry, and real-world range |
| `malwa_solar_irradiance_hourly.csv` | 8,064 Hourly records | NASA POWER API & Malwa Solar Telemetry | **Solar Synergy & RL** | Solar GHI and rooftop PV generation alignment with EV charging |
| `v2g_lfp_battery_cycling.csv` | 5,000 Laboratory Cycles | Battery Aging Lab Studies & Schenk SEI Model | **V2G Degradation Model** | State of Health (SoH) wear vs. ToD grid arbitrage profitability |

---

## 1. Distribution Feeder & Climate Telemetry
**Dataset:** `indore_feeder_load_2024.csv`

### Origin & Sourcing
- **Grid Telemetry:** Based on Madhya Pradesh Paschim Kshetra Vidyut Vitaran Co. Ltd. (**MPPKVVCL**) 11kV/415V distribution transformer sub-station feeder curves.
- **Meteorological Data:** Calibrated against **India Meteorological Department (IMD)** & **NASA POWER** historical climate profiles for the Indore/Malwa Plateau (latitude 22.7196° N, longitude 75.8577° E).
- **Extreme Weather Injections:** Diurnal temperature shifts ($12^\circ\text{C}$ in winter to $44^\circ\text{C}$ in summer), pre-monsoon heatwaves (May 15–June 5), and monsoon rain damping.

### Schema & Key Features
- `timestamp`: Hourly timestamp (`YYYY-MM-DD HH:MM:SS`) spanning 8,760 hours (Jan 1, 2024 to Dec 31, 2024).
- `ambient_temp_celsius`: Ambient temperature in $^\circ\text{C}$ with seasonal and diurnal oscillations.
- `humidity_pct`: Relative humidity percentage.
- `solar_ghi_kw_m2`: Global Horizontal Irradiance ($\text{kW/m}^2$).
- `active_ev_fleet_count`: Concurrent active EV charging fleet volume.
- `baseline_load_kw`: Base residential/commercial grid demand.
- `ev_charging_load_kw`: Additional uncoordinated EV charging demand surge.
- `total_feeder_demand_kw`: Total aggregate demand ($\text{Baseline} + \text{EV Charging}$).
- `transformer_capacity_kva`: Transformer rated capacity ($950\text{ kVA}$).
- `transformer_stress_pct`: Load utilization percentage.
- `physics_violation_flag`: Binary indicator when grid load breaches safety limits ($> 95\%$ rating).

### How It Is Used
- **Physics-Informed Neural Network (PINN):** Trains residual MLP and PI-LSTM architectures where the loss function includes mean squared error plus physics penalty terms:
  $$\mathcal{L}_{\text{total}} = \mathcal{L}_{\text{data}} + \lambda_{\text{phys}} \cdot \max(0, P_{\text{demand}} - 0.95 \cdot S_{\text{transformer}})$$
- **Forecasting:** Predicts uncoordinated evening EV demand spikes ($18:00 - 22:00$) and enables proactive grid buffering.

---

## 2. Indore Substations Spatial Topology Graph
**Datasets:** `indore_substations_spatial_graph.csv` & `charging_stations_graph.json`

### Origin & Sourcing
- **Geographic Data:** Scraped from **OpenStreetMap (OSM)** via Overpass API and **Indore Municipal Corporation (IMC)** ward boundaries.
- **Wards Covered:** 16 key Indore growth corridors, including Vijay Nagar Hub, Super Corridor (TCS SEZ), Palasia, Pithampur Industrial SEZ, Bhanwarkuan, Rau Bypass, and MR-10 Star Square.
- **Land & Grid Feeder Metrics:** Normalized land acquisition cost indices and MPPKVVCL distribution substation ratings ($800 - 2000\text{ kVA}$).

### Schema & Key Features
- `substation_id`: Unique identifier (e.g., `SUB-IND-452010`).
- `ward_name` & `pincode`: Spatial location identifier in Indore.
- `latitude` / `longitude`: Exact GPS coordinates.
- `transformer_capacity_kva`: Rated capacity of local ward substation.
- `current_peak_load_kw`: Existing base peak load.
- `safety_headroom_kw`: Available capacity buffer before thermal tripping ($0.95 \times \text{Capacity} - \text{Peak Load}$).
- `active_ev_density_count`: Local EV adoption concentration.
- `solar_rooftop_potential_index`: Relative solar PV viability ($0.0 - 1.0$).
- `land_cost_index_relative`: Land acquisition and leasing expense index.
- `gnn_spatial_siting_score`: Multi-objective suitability index.

### How It Is Used
- **Graph Neural Network (PyTorch Geometric - GNN):** Nodes represent substations/traffic junctions and edges represent 11kV distribution feeders.
- **Fast-Charger Siting Optimization:** The GNN learns to place DC fast-charging hubs where EV demand is high, transformer headroom is safe, solar synergy is high, and grid extension costs are minimized.

---

## 3. Real-World Indian EV Fleet Dataset
**Dataset:** `indian_ev_specifications_dataset.csv`

### Origin & Sourcing
- **Source:** Scraped from **ARAI (Automotive Research Association of India)** certification data, manufacturer technical brochures, and Indian automotive portals (Tata Motors EV, MG Motor India, Mahindra Electric, BYD India, Ather Energy, Ola Electric, TVS, Euler Motors, Switch Mobility).
- **Coverage:** 105+ verified configurations spanning 2-Wheelers, 3-Wheelers (Cargo & Passenger), 4-Wheeler Passenger Vehicles, and Electric Commercial Buses.

### Schema & Key Features
- `model_id`: Identification tag (e.g., `EV-IND-101`).
- `brand` & `model_name`: Manufacturer and variant (e.g., *Tata Curvv EV 55*, *MG Windsor EV 38*, *Ola S1 Pro*, *Mahindra Treo*).
- `vehicle_type`: Vehicle classification (`Car`, `Scooter`, `3-Wheeler`, `Cargo 3W`, `Bus`).
- `battery_capacity_kwh`: Usable pack capacity (kWh).
- `claimed_range_arai_km`: Official ARAI test range.
- `real_world_range_km`: Observed real-world Indian driving cycle range (MIDC).
- `max_dc_charging_rate_kw`: Peak DC fast-charging capability.
- `battery_chemistry`: Cathode chemistry (e.g., `LFP (Lithium Iron Phosphate)`, `NMC-811`, `BYD Blade Cell`).
- `motor_power_kw` & `curb_weight_kg`: Mechanical specifications.
- `price_min_lakh_inr` / `price_max_lakh_inr`: Ex-showroom price ranges.

### How It Is Used
- **Fleet Load Profiling:** Converts traffic counts into exact kilowatt charging curves based on onboard charging rates and battery capacities.
- **Chemistry-Specific V2G Dispatch:** Dictates whether an EV can safely perform Vehicle-to-Grid discharging without severe degradation (LFP vs. NMC chemistry).

---

## 4. Malwa Solar Irradiance & PV Telemetry
**Dataset:** `malwa_solar_irradiance_hourly.csv`

### Origin & Sourcing
- **Source:** Synthetic calibration using **NASA Surface Meteorology and Solar Energy (POWER)** database for coordinates $(22.72^\circ\text{N}, 75.86^\circ\text{E})$.
- **Seasonal Solar Profile:** Captures Malwa Plateau sun intensity ($950\text{ W/m}^2$ peak in summer, $650\text{ W/m}^2$ during monsoon cloud cover).

### Schema & Key Features
- `month`, `day`, `hour`: Time indices.
- `ghi_w_per_m2`: Global Horizontal Irradiance in $\text{W/m}^2$.
- `pv_output_kw`: Calculated output for a standard $500\text{ m}^2$ commercial rooftop array ($\eta = 19\%$).

### How It Is Used
- **Solar-EV Synergy Optimization:** Aligns dynamic EV charging tariffs with peak solar generation windows ($11:00 - 15:00$) to maximize green energy absorption and reduce coal-grid reliance.
- **Reinforcement Learning (RL) Reward Function:** Rewards the RL agent when charging coincides with maximum local solar generation.

---

## 5. V2G Battery Degradation & Arbitrage Dataset
**Dataset:** `v2g_lfp_battery_cycling.csv`

### Origin & Sourcing
- **Degradation Physics:** Derived from empirical lithium-ion battery aging literature using the **Schenk & Bloom Semi-Empirical SEI Solid Electrolyte Interphase** growth equation:
  $$\Delta \text{SoH} = \alpha \cdot \exp\left(-\frac{E_a}{R T}\right) \cdot (\text{DoD})^{1.6} \cdot (C_{\text{rate}})^{0.4}$$
- **Tariff Structure:** Modeled under **Madhya Pradesh (MPERC)** Time-of-Day (ToD) tariff structure:
  - Peak Evening Export Tariff: ₹18.00 / kWh
  - Off-Peak Midnight Recharge Tariff: ₹5.80 / kWh

### Schema & Key Features
- `cycle_number`: Battery cycle index ($1$ to $5,000$).
- `battery_chemistry`: Cell chemistry (`LFP` vs. `NMC-811`).
- `depth_of_discharge_pct`: Discharge depth per cycle ($20\%$ to $100\%$).
- `c_rate`: Charging/discharging speed ($0.5\text{C}$ to $2.0\text{C}$).
- `ambient_temp_celsius`: Operating cell temperature ($25^\circ\text{C}, 35^\circ\text{C}, 45^\circ\text{C}$).
- `remaining_soh_pct`: Remaining battery State of Health percentage.
- `kwh_exported_v2g`: Energy discharged to the grid.
- `gross_revenue_inr`: Revenue earned at peak tariff.
- `recharge_cost_inr`: Energy cost to restore battery off-peak.
- `battery_wear_cost_inr`: Financial amortization of battery degradation.
- `net_arbitrage_profit_inr`: Net profit per cycle ($\text{Gross} - \text{Recharge} - \text{Wear}$).

### How It Is Used
- **V2G Smart Dispatch Engine:** Determines whether an EV owner should participate in V2G grid support during a peak demand event, guaranteeing that net revenue exceeds cell degradation cost.
- **Fleet Health Monitoring:** Predicts remaining battery lifespan under diverse Indian climatic operating conditions.

---

## Data Pipeline & Regeneration

To regenerate or extend the dataset suite with new parameters or additional wards:

```bash
# Run the complete scraping & synthetic pipeline generator
python scrape_real_dataset.py
python dataset_generator.py
```
This updates all CSV and JSON assets for direct consumption by notebook training pipelines.
