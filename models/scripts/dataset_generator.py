"""
ChargeSense AI — Dataset Generator for AI/ML Model Training Pipelines
Generates realistic, physically consistent datasets based on Indore & MPPKVVCL Discom distribution data.
"""

import os
import sys
import json
import math
import random

# Ensure UTF-8 output encoding across platforms
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

import pandas as pd
import numpy as np

def ensure_dirs():
    os.makedirs("models/data", exist_ok=True)
    os.makedirs("models/scripts", exist_ok=True)
    os.makedirs("models/notebooks", exist_ok=True)

def generate_feeder_load_dataset():
    """Generates 8,760 hours (1 full year) of Indore distribution feeder telemetry."""
    print("[1/4] Generating 8,760 hours of MPPKVVCL feeder telemetry...")
    hours = 8760
    dates = pd.date_range(start="2024-01-01 00:00:00", periods=hours, freq="h")
    
    records = []
    base_daily_profile = [
        320, 290, 260, 250, 270, 340, 480, 590, 620, 640, 660, 680,
        690, 670, 640, 620, 650, 740, 830, 860, 810, 720, 540, 410
    ]
    
    np.random.seed(42)
    random.seed(42)

    for i, dt in enumerate(dates):
        h = dt.hour
        month = dt.month
        day_of_week = dt.weekday()
        
        # Seasonal ambient temperature in Indore (Malwa)
        # May-June: Heatwaves (38 - 44 C), July-August: Monsoon (24 - 30 C), Dec-Jan: Winter (12 - 25 C)
        if month in [4, 5, 6]:
            temp_base = 35 + 8 * math.sin((h - 9) * math.pi / 12)
            is_heatwave = month == 5 and 10 <= dt.day <= 25
            temp = temp_base + (4.5 if is_heatwave else 0) + np.random.normal(0, 1.2)
            humidity = 25 + np.random.normal(0, 5)
            precip = 0.0
        elif month in [7, 8, 9]:
            temp = 26 + 4 * math.sin((h - 9) * math.pi / 12) + np.random.normal(0, 1.0)
            humidity = 82 + np.random.normal(0, 8)
            is_cloudburst = month == 8 and dt.day in [5, 6, 18, 19]
            precip = (18.5 if is_cloudburst else 1.2) if np.random.rand() > 0.7 else 0.0
        else:
            temp = 20 + 7 * math.sin((h - 9) * math.pi / 12) + np.random.normal(0, 1.0)
            humidity = 45 + np.random.normal(0, 5)
            precip = 0.0
        
        # Weather impact multipliers
        weather_multiplier = 1.0
        if temp > 40:
            weather_multiplier += (temp - 40) * 0.035 # AC & battery cooling surge
        if humidity > 80 and precip > 10:
            weather_multiplier += 0.09 # Monsoon grid transmission loss
            
        base_kw = base_daily_profile[h] * weather_multiplier * (1.05 if day_of_week < 5 else 0.96)
        ev_fleets = int(25 + 15 * math.sin((h - 8) * math.pi / 12) + np.random.randint(-5, 10))
        ev_fleets = max(5, ev_fleets)
        
        actual_demand_kw = base_kw + (ev_fleets * 18.5) + np.random.normal(0, 12)
        actual_demand_kw = max(180, actual_demand_kw)
        
        records.append({
            "timestamp": dt.strftime("%Y-%m-%d %H:%M:%S"),
            "hour": h,
            "day_of_week": day_of_week,
            "month": month,
            "temperature_c": round(temp, 1),
            "humidity_pct": round(min(100, max(10, humidity)), 1),
            "precipitation_mm": round(precip, 1),
            "ev_active_chargers": ev_fleets,
            "feeder_voltage_v": round(11000 - (actual_demand_kw * 0.42) + np.random.normal(0, 15), 1),
            "grid_demand_kw": round(actual_demand_kw, 1),
            "transformer_thermal_limit_kw": 1000.0
        })

    df = pd.DataFrame(records)
    output_path = "models/data/indore_feeder_load_2024.csv"
    df.to_csv(output_path, index=False)
    print(f"-> Saved Feeder Telemetry: {output_path} ({len(df)} rows)")

def generate_spatial_graph_dataset():
    """Generates graph topology for Indore zones and candidate EVCS nodes."""
    print("[2/4] Generating Indore EVCS & Feeder Graph dataset...")
    pincodes = [
        {"id": "MP-IND-452001", "name": "Rajwada / MG Road", "lat": 22.7196, "lon": 75.8577, "peakMW": 8.4, "capacityMW": 12.0, "evIndex": 0.88},
        {"id": "MP-IND-452010", "name": "Vijay Nagar / Scheme 54", "lat": 22.7533, "lon": 75.8937, "peakMW": 14.2, "capacityMW": 18.5, "evIndex": 0.95},
        {"id": "MP-IND-452008", "name": "Bhawarkua / AB Road", "lat": 22.6926, "lon": 75.8676, "peakMW": 11.0, "capacityMW": 14.0, "evIndex": 0.82},
        {"id": "MP-IND-452009", "name": "Annapurna / Sudama Nagar", "lat": 22.6987, "lon": 75.8361, "peakMW": 7.8, "capacityMW": 10.5, "evIndex": 0.74},
        {"id": "MP-IND-452016", "name": "Palasia / Old Palasia", "lat": 22.7244, "lon": 75.8839, "peakMW": 9.6, "capacityMW": 13.0, "evIndex": 0.91},
        {"id": "MP-IND-452011", "name": "Rau / Bypass Corridors", "lat": 22.6288, "lon": 75.8052, "peakMW": 6.5, "capacityMW": 11.0, "evIndex": 0.79},
        {"id": "MP-IND-452018", "name": "Super Corridor / TCS SEZ", "lat": 22.7794, "lon": 75.8214, "peakMW": 15.8, "capacityMW": 22.0, "evIndex": 0.98},
        {"id": "MP-IND-452005", "name": "Pologround Industrial", "lat": 22.7410, "lon": 75.8450, "peakMW": 18.0, "capacityMW": 24.0, "evIndex": 0.65}
    ]
    
    edges = []
    for i, src in enumerate(pincodes):
        for j, dst in enumerate(pincodes):
            if i != j:
                dist = math.sqrt((src["lat"] - dst["lat"])**2 + (src["lon"] - dst["lon"])**2) * 111.0 # approx km
                if dist < 8.5: # connected grid distribution feeders
                    edges.append({
                        "source": src["id"],
                        "target": dst["id"],
                        "distance_km": round(dist, 2),
                        "line_impedance_ohm": round(dist * 0.18, 3),
                        "max_feeder_capacity_mw": 15.0
                    })
                    
    graph_data = {"nodes": pincodes, "edges": edges}
    output_path = "models/data/charging_stations_graph.json"
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(graph_data, f, indent=2)
    print(f"-> Saved Graph Topology: {output_path} ({len(pincodes)} nodes, {len(edges)} edges)")

def generate_solar_dataset():
    """Generates Malwa Plateau hourly solar irradiance and PV generation logs."""
    print("[3/4] Generating Malwa Plateau solar irradiance dataset...")
    records = []
    for m in range(1, 13):
        for d in range(1, 29):
            for h in range(24):
                if 6 <= h <= 18:
                    peak_hour = 12.5
                    bell = max(0, math.cos((h - peak_hour) / 6.5 * (math.pi / 2)))
                    # Malwa irradiance peak ~ 950 W/m2 in summer, ~ 650 W/m2 in monsoon
                    season_factor = 0.95 if m in [3, 4, 5] else 0.62 if m in [7, 8] else 0.85
                    ghi = round(bell * 980 * season_factor * (0.9 + random.random() * 0.2), 1)
                    rooftop_kw = round(ghi * 0.001 * 0.19 * 500, 1) # 500 sq.m PV array, 19% efficiency
                else:
                    ghi = 0.0
                    rooftop_kw = 0.0
                    
                records.append({
                    "month": m,
                    "day": d,
                    "hour": h,
                    "ghi_w_per_m2": ghi,
                    "pv_output_kw": rooftop_kw
                })
                
    df = pd.DataFrame(records)
    output_path = "models/data/malwa_solar_irradiance_hourly.csv"
    df.to_csv(output_path, index=False)
    print(f"-> Saved Solar Telemetry: {output_path} ({len(df)} rows)")

def generate_v2g_cycling_dataset():
    """Generates 3,000 cycle LFP battery degradation lab test measurements."""
    print("[4/4] Generating V2G LFP Battery Degradation dataset...")
    records = []
    soh = 100.0
    for cycle in range(1, 3001):
        # Semi-empirical Schenk wear
        dod = 0.8 if cycle % 2 == 0 else 0.5
        c_rate = 1.0 if cycle % 3 == 0 else 0.5
        wear = 0.00035 * (dod ** 1.6) * (c_rate ** 0.4) * (1 + (cycle / 1000) * 0.08)
        soh -= wear
        records.append({
            "cycle_number": cycle,
            "dod": dod,
            "c_rate": c_rate,
            "cell_temp_c": round(28 + c_rate * 8 + random.random() * 2, 1),
            "measured_soh_pct": round(max(60.0, soh), 3),
            "internal_resistance_milli_ohm": round(15.0 * (100.0 / max(60.0, soh)), 2)
        })
        
    df = pd.DataFrame(records)
    output_path = "models/data/v2g_lfp_battery_cycling.csv"
    df.to_csv(output_path, index=False)
    print(f"-> Saved V2G Battery Degradation: {output_path} ({len(df)} rows)")

if __name__ == "__main__":
    ensure_dirs()
    generate_feeder_load_dataset()
    generate_spatial_graph_dataset()
    generate_solar_dataset()
    generate_v2g_cycling_dataset()
    print("\n[SUCCESS] All training datasets generated successfully in models/data/")
