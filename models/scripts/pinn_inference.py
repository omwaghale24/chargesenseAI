"""
PINN Demand Model Inference Engine (ChargeSense AI)
==================================================
Loads trained PyTorch PINN weights and performs physics-constrained
grid feeder demand forecasting under normal and extreme weather scenarios.
"""

import json
import math
import os
import sys

def relu(vector):
    return [max(0.0, x) for x in vector]

def matmul_vec(matrix, vector, bias):
    # matrix shape: [out_dim, in_dim], vector: [in_dim], bias: [out_dim]
    out = []
    for row, b in zip(matrix, bias):
        val = sum(r * v for r, v in zip(row, vector)) + b
        out.append(val)
    return out

class PINNInferenceEngine:
    def __init__(self, weights_json_path="models/saved_models/pinn_demand_model_weights.json"):
        if not os.path.exists(weights_json_path):
            raise FileNotFoundError(f"Model weights file not found at: {weights_json_path}")
            
        with open(weights_json_path, 'r') as f:
            self.model_data = json.load(f)
            
        self.layers = self.model_data["layers"]
        self.norm = self.model_data["normalization_params"]
        
    def predict(self, hour, day_of_week, ambient_temp_c, humidity_pct, solar_ghi, active_ev_count):
        """
        Runs the full 3-Layer MLP forward pass with exact PyTorch weights.
        """
        # 1. Normalize Inputs
        raw_inputs = [hour, day_of_week, ambient_temp_c, humidity_pct, solar_ghi, active_ev_count]
        x_norm = []
        for val, x_min, x_max in zip(raw_inputs, self.norm["X_min"], self.norm["X_max"]):
            norm_val = (val - x_min) / (x_max - x_min + 1e-8)
            norm_val = max(0.0, min(1.0, norm_val)) # clip to [0, 1]
            x_norm.append(norm_val)

        # 2. Layer 1: Linear(6, 32) + ReLU
        h1 = relu(matmul_vec(self.layers["net_0_weight"], x_norm, self.layers["net_0_bias"]))
        
        # 3. Layer 2: Linear(32, 16) + ReLU
        h2 = relu(matmul_vec(self.layers["net_2_weight"], h1, self.layers["net_2_bias"]))
        
        # 4. Layer 3: Linear(16, 1) [Output Layer]
        out_norm = matmul_vec(self.layers["net_4_weight"], h2, self.layers["net_4_bias"])[0]
        
        # 5. Unnormalize Prediction to kW
        y_min = self.norm["y_min"]
        y_max = self.norm["y_max"]
        predicted_kw = out_norm * (y_max - y_min) + y_min
        
        # 6. Physics Check: Transformer Thermal Capacity Headroom (902.5 kW limit)
        thermal_limit = self.norm["thermal_limit_kw"]
        is_thermal_trip_risk = predicted_kw > thermal_limit
        headroom_kw = thermal_limit - predicted_kw
        
        return {
            "predicted_demand_kw": round(predicted_kw, 2),
            "thermal_limit_kw": thermal_limit,
            "headroom_remaining_kw": round(headroom_kw, 2),
            "is_thermal_trip_risk": is_thermal_trip_risk,
            "raw_inputs": {
                "hour": hour,
                "ambient_temp_c": ambient_temp_c,
                "active_ev_count": active_ev_count
            }
        }

if __name__ == '__main__':
    engine = PINNInferenceEngine()
    print("==========================================================")
    print("   CHARGESENSE AI — PINN PYTORCH INFERENCE ENGINE TEST    ")
    print("==========================================================")
    
    # Test 1: Normal Mild Condition (25°C, 300 EVs, Hour 10)
    res_normal = engine.predict(hour=10, day_of_week=2, ambient_temp_c=25.0, humidity_pct=45.0, solar_ghi=0.75, active_ev_count=300)
    print(f"Normal Condition  -> Predicted Load: {res_normal['predicted_demand_kw']} kW | Headroom: {res_normal['headroom_remaining_kw']} kW | Thermal Trip Risk: {res_normal['is_thermal_trip_risk']}")
    
    # Test 2: Extreme Heatwave & Surge (42°C, 950 EVs, Hour 18)
    res_surge = engine.predict(hour=18, day_of_week=4, ambient_temp_c=42.0, humidity_pct=75.0, solar_ghi=0.10, active_ev_count=950)
    print(f"Heatwave Surge    -> Predicted Load: {res_surge['predicted_demand_kw']} kW | Headroom: {res_surge['headroom_remaining_kw']} kW | Thermal Trip Risk: {res_surge['is_thermal_trip_risk']}")
    print("==========================================================")
