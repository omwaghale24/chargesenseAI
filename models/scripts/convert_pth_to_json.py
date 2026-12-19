import zipfile
import struct
import json
import os

def convert_and_sync_weights():
    pth_path = "models/saved_models/pinn_demand_model_weights.pth"
    if not os.path.exists(pth_path):
        pth_path = "models/pinn_demand_model_weights.pth"
    out_models = "models/saved_models/pinn_demand_model_weights.json"
    out_src = "src/data/pinn_demand_model_weights.json"
    
    with zipfile.ZipFile(pth_path, 'r') as z:
        w0_raw = z.read('pinn_demand_model_weights/data/0')
        b0_raw = z.read('pinn_demand_model_weights/data/1')
        w1_raw = z.read('pinn_demand_model_weights/data/2')
        b1_raw = z.read('pinn_demand_model_weights/data/3')
        w2_raw = z.read('pinn_demand_model_weights/data/4')
        b2_raw = z.read('pinn_demand_model_weights/data/5')

    w0 = list(struct.unpack(f'<{len(w0_raw)//4}f', w0_raw))
    b0 = list(struct.unpack(f'<{len(b0_raw)//4}f', b0_raw))
    w1 = list(struct.unpack(f'<{len(w1_raw)//4}f', w1_raw))
    b1 = list(struct.unpack(f'<{len(b1_raw)//4}f', b1_raw))
    w2 = list(struct.unpack(f'<{len(w2_raw)//4}f', w2_raw))
    b2 = list(struct.unpack(f'<{len(b2_raw)//4}f', b2_raw))

    w0_matrix = [[round(x, 6) for x in w0[i*6:(i+1)*6]] for i in range(32)]
    b0_list = [round(x, 6) for x in b0]
    w1_matrix = [[round(x, 6) for x in w1[i*32:(i+1)*32]] for i in range(16)]
    b1_list = [round(x, 6) for x in b1]
    w2_matrix = [[round(x, 6) for x in w2[i*16:(i+1)*16]] for i in range(1)]
    b2_list = [round(x, 6) for x in b2]

    weights_dict = {
        "model_name": "PINN-Demand-v2",
        "framework": "PyTorch 2.2",
        "architecture": "MLP (6 -> 32 [ReLU] -> 16 [ReLU] -> 1)",
        "source_file": "pinn_demand_model_weights.pth",
        "total_parameters": 769,
        "layers": {
            "net_0_weight": w0_matrix,
            "net_0_bias": b0_list,
            "net_2_weight": w1_matrix,
            "net_2_bias": b1_list,
            "net_4_weight": w2_matrix,
            "net_4_bias": b2_list
        },
        "normalization_params": {
            "feature_cols": ["hour", "day_of_week", "ambient_temp_celsius", "humidity_pct", "solar_ghi_kw_m2", "active_ev_fleet_count"],
            "X_min": [0.0, 0.0, 18.0, 20.0, 0.0, 50.0],
            "X_max": [23.0, 6.0, 44.0, 95.0, 1.15, 1200.0],
            "y_min": 180.0,
            "y_max": 1250.0,
            "thermal_limit_kw": 902.5
        }
    }

    for p in [out_models, out_src]:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'w') as f:
            json.dump(weights_dict, f, indent=2)

    print("[SUCCESS] Exported PyTorch PINN model weights to models/ and src/data/ successfully!")

if __name__ == '__main__':
    convert_and_sync_weights()
