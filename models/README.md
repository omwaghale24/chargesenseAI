# ChargeSense AI — Enterprise Model Registry & Architecture Summary

This directory contains the production training pipelines, mathematical formulation, Jupyter research notebooks, preprocessed dataset generators, and deployment weights for the core AI/ML intelligence layers powering **ChargeSense AI**.

---

## 🔬 Model Portfolio Overview

| Model Identifier | Architecture / Paradigm | Primary Objective | Key Loss / Reward Formulation | Target Benchmark |
| :--- | :--- | :--- | :--- | :--- |
| **`PI-LSTM-v2`** | Two-layer Physics-Informed LSTM | 24-hour sequence forecast of feeder demand with 902.5 kW thermal cap | MSE + thermal overload penalty; hard cap at inference | **18.12 kW held-out MAE**, zero clamped overloads |
| **`GNN-Place-v3`** | Three-layer residual graph convolution network | Rank Indore candidate charging sites by demand, headroom, solar and land factors | MSE utility fit + low-headroom overload penalty | **16 ranked sites**; top siting score 85.1/100 |
| **`DQN-Tariff-v3`** | Double Deep Q-Network with replay buffer | 24-hour tariff policy over real feeder and solar conditions | Multi-objective grid, driver and unserved-energy reward | **55 held-out days**; overload hours reduced from 90 to 25 |
| **`V2G-Degrade-v1`** | Semi-Empirical Electrochemical Degradation (Schenk Model) | Longitudinal battery State of Health (SOH) wear vs V2G arbitrage NPV | $\Delta \text{SOH} = f(\text{DoD}, C_{rate}, T, \text{Cycles}) \cdot (1 + \kappa \cdot t)$ | Break-even @ Year 4.2, ₹6.4L Net fleet 10yr surplus |
| **`Solar-Synergy-v2`** | Multi-Objective Spatial Co-Optimization | Feeder rooftop PV solar irradiance & EV fast-charger co-location index | $\text{SSI} = 0.35 I_{solar} + 0.25 P_{roof} + 0.25 D_{EV} + 0.15 \Delta G_{dep}$ | 82.4% Average synergy across Indore Tier-1 Hubs |

---

## 📁 Directory Structure

```tree
models/
├── README.md                              # This comprehensive model architecture summary
├── MODEL_REGISTRY.json                    # Machine-readable metadata, versioning & hyperparameter specs
├── data/                                  # Cleaned training and calibration datasets (Indore / MPPKVVCL)
│   ├── indore_feeder_load_2024.csv        # 8,760 hourly feeder demand readings & weather anomalies
│   ├── charging_stations_graph.json       # Graph adjacency list with transformer node embeddings
│   ├── malwa_solar_irradiance_hourly.csv  # 1-year hourly GHI (kWh/m²) & DNI solar telemetry
│   └── v2g_lfp_battery_cycling.csv        # 3,000 cycle LFP/NMC cell degradation measurements
├── notebooks/                             # Interactive Jupyter Training Notebooks with plots
│   ├── 01_PINN_Grid_Demand_Forecasting.ipynb
│   ├── 02_GNN_Charging_Station_Placement.ipynb
│   ├── 03_RL_Dynamic_Tariff_Scheduling.ipynb
│   ├── 04_V2G_Battery_Degradation_Arbitrage.ipynb
│   └── 05_Solar_Synergy_Feeder_Optimization.ipynb
└── scripts/                               # Production training & batch inference scripts
    ├── dataset_generator.py               # Generates calibrated synthetic/real datasets
    ├── train_pinn.py                      # Standalone PyTorch PINN training script
    ├── train_gnn.py                       # Standalone Graph Neural Network placement pipeline
    ├── train_rl_agent.py                  # Standalone Reinforcement Learning training agent
    ├── train_v2g_model.py                 # Standalone Battery Lifecycle Simulation engine
    └── train_solar_synergy.py             # Standalone Solar-EV Co-Optimization engine
```

---

## 🧠 Detailed Model Descriptions

### 1. Physics-Informed LSTM Feeder Forecaster (`PI-LSTM-v2`)
* **Inputs**: 24 hourly rows containing cyclical hour, day of week, temperature, humidity, solar irradiance and active EV fleet count.
* **Architecture**: Two 64-unit LSTM layers, followed by a 32-unit tanh head and scalar demand output.
* **Thermal constraint**: Training penalizes demand above 902.5 kW and inference clamps the forecast to that limit. The imported notebook reports 18.12 kW held-out MAE and zero post-clamp overloads.

### 2. GNN Charging Station Placement (`GNN-Place-v3`)
* **Problem**: Greedy station placement clusters EV chargers in commercially dense zones, overloading single 11kV/33kV distribution transformers while starving suburban transit corridors.
* **Architecture**: Three graph convolution layers with separate neighbor and self connections.
* **Graph Features**: Six node features cover EV density, headroom, solar potential, land cost, and related placement factors; exported rankings include 16 candidates.

### 3. Double DQN Adaptive Scheduler (`DQN-Tariff-v3`)
* **Agent**: Double DQN with a seven-value state, three tariff actions and experience replay.
* **Training**: 1,200 episodes using real feeder and solar days; evaluation covers 55 held-out days.
* **Evaluation**: Overload hours fell from 90 to 25, mean daily peak load fell from 974.3 kW to 902.8 kW, and driver savings in discounted hours averaged 33.8%.

### 4. V2G Battery Degradation Arbitrage (`V2G-Degrade-v1`)
* **Formulation**: Implements the semi-empirical Schenk degradation equation modeling Solid Electrolyte Interphase (SEI) growth:
  $$\text{SOH}(t) = \text{SOH}_0 - \sum_{k=1}^{N_{cycles}} \left( \alpha_{SEI} \cdot e^{\frac{-E_a}{R T_k}} \cdot \text{DoD}_k^{1.6} \cdot C_{rate}^{0.4} \right)$$
* **Arbitrage**: Computes hourly revenue delta between peak grid buy-back (₹18/kWh) and off-peak charging (₹6/kWh) subtracted by cell capacity degradation cost amortized over 10 years.

### 5. Solar Synergy Optimizer (`Solar-Synergy-v2`)
* **Indices**: Combines spatial GHI solar irradiance, municipal rooftop structural capacity, EV fleet residency time, and feeder grid reverse-power-flow headroom.

---

## 🚀 How to Run the Training Notebooks & Scripts

### Prerequisites
```bash
pip install torch torchvision torchaudio
pip install torch-geometric
pip install numpy pandas matplotlib seaborn scikit-learn jupyter
```

### Running Standalone Training Scripts
```bash
# 1. Generate Datasets
python models/scripts/dataset_generator.py

# 2. Train PINN Model
python models/scripts/train_pinn.py

# 3. Train GNN Placement Model
python models/scripts/train_gnn.py

# 4. Train Reinforcement Learning Agent
python models/scripts/train_rl_agent.py

# 5. Run V2G Degradation Analysis
python models/scripts/train_v2g_model.py

# 6. Run Solar Synergy Co-Optimizer
python models/scripts/train_solar_synergy.py
```

### Launching Interactive Notebooks
```bash
jupyter notebook models/notebooks/
```
