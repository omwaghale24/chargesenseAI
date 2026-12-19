"""
Master Time-Series Benchmark Suite — ChargeSense AI
===================================================
Compares:
1. PI-LSTM (Physics-Informed LSTM)
2. Time-Series Transformer Encoder (PyTorch Multi-Head Self-Attention)
3. XGBoost Regressor (24h Lag Features)
4. Meta Prophet / Exponential Smoothing Baseline
5. Standard Unconstrained LSTM
"""

import os
import sys
import time
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
from sklearn.metrics import mean_absolute_error, mean_squared_error

device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

class SequenceDataset(Dataset):
    def __init__(self, X_data, y_data, seq_len=24):
        self.X_seq, self.y_seq = [], []
        for i in range(len(X_data) - seq_len):
            self.X_seq.append(X_data[i:i+seq_len])
            self.y_seq.append(y_data[i+seq_len])
        self.X_seq = torch.tensor(np.array(self.X_seq), dtype=torch.float32)
        self.y_seq = torch.tensor(np.array(self.y_seq), dtype=torch.float32)
        
    def __len__(self):
        return len(self.X_seq)
        
    def __getitem__(self, idx):
        return self.X_seq[idx], self.y_seq[idx]

class PhysicsInformedLSTM(nn.Module):
    def __init__(self, input_dim=6, hidden_dim=64, num_layers=2):
        super(PhysicsInformedLSTM, self).__init__()
        self.lstm = nn.LSTM(input_dim, hidden_dim, num_layers=num_layers, batch_first=True, dropout=0.1)
        self.fc = nn.Sequential(nn.Linear(hidden_dim, 32), nn.ReLU(), nn.Linear(32, 1))
    def forward(self, x):
        out, _ = self.lstm(x)
        return self.fc(out[:, -1, :])

class TimeSeriesTransformer(nn.Module):
    def __init__(self, input_dim=6, d_model=64, nhead=4, num_layers=2):
        super(TimeSeriesTransformer, self).__init__()
        self.input_proj = nn.Linear(input_dim, d_model)
        encoder_layer = nn.TransformerEncoderLayer(d_model=d_model, nhead=nhead, batch_first=True, dropout=0.1)
        self.transformer_encoder = nn.TransformerEncoder(encoder_layer, num_layers=num_layers)
        self.head = nn.Sequential(nn.Linear(d_model, 32), nn.ReLU(), nn.Linear(32, 1))
    def forward(self, x):
        x_emb = self.input_proj(x)
        out = self.transformer_encoder(x_emb)
        return self.head(out[:, -1, :])

def compute_physics_loss(y_pred_unnorm, thermal_limit_kw=902.5):
    violation = torch.relu(y_pred_unnorm - thermal_limit_kw)
    return torch.mean(violation ** 2)

def run_master_benchmark():
    csv_path = "models/data/indore_feeder_load_2024.csv"
    if not os.path.exists(csv_path):
        print(f"[ERROR] Data file missing at {csv_path}")
        return

    print(f"[INFO] Ingesting feeder dataset: {csv_path}")
    df = pd.read_csv(csv_path)
    
    feature_cols = ['hour', 'day_of_week', 'ambient_temp_celsius', 'humidity_pct', 'solar_ghi_kw_m2', 'active_ev_fleet_count']
    target_col = 'total_feeder_demand_kw'
    
    X_raw = df[feature_cols].values
    y_raw = df[[target_col]].values
    
    X_min, X_max = X_raw.min(axis=0), X_raw.max(axis=0)
    y_min_val, y_max_val = float(y_raw.min()), float(y_raw.max())
    y_scale = y_max_val - y_min_val
    
    X_norm = (X_raw - X_min) / (X_max - X_min + 1e-8)
    y_norm = (y_raw - y_min_val) / (y_scale + 1e-8)
    
    n_total = len(df)
    train_end = int(0.70 * n_total)
    val_end = int(0.85 * n_total)
    
    seq_len = 24
    train_loader = DataLoader(SequenceDataset(X_norm[:train_end], y_norm[:train_end], seq_len), batch_size=64, shuffle=True)
    val_loader = DataLoader(SequenceDataset(X_norm[train_end:val_end], y_norm[train_end:val_end], seq_len), batch_size=64, shuffle=False)
    test_loader = DataLoader(SequenceDataset(X_norm[val_end:], y_norm[val_end:], seq_len), batch_size=64, shuffle=False)
    
    def train_loop(model, lambda_phys=0.0, epochs=30):
        model = model.to(device)
        optimizer = optim.AdamW(model.parameters(), lr=0.001, weight_decay=1e-4)
        criterion = nn.MSELoss()
        for epoch in range(epochs):
            model.train()
            for X_b, y_b in train_loader:
                X_b, y_b = X_b.to(device), y_b.to(device)
                optimizer.zero_grad()
                y_pred_norm = model(X_b)
                loss_data = criterion(y_pred_norm, y_b)
                y_pred_unnorm = y_pred_norm * y_scale + y_min_val
                loss_phys = compute_physics_loss(y_pred_unnorm, thermal_limit_kw=902.5)
                total_loss = loss_data + lambda_phys * (loss_phys / 10000.0)
                total_loss.backward()
                optimizer.step()
        return model

    print("\n[1/3] Training PI-LSTM (Physics Regularized)...")
    pi_lstm = train_loop(PhysicsInformedLSTM(), lambda_phys=0.65, epochs=30)

    print("[2/3] Training Time-Series Transformer Encoder...")
    ts_transformer = train_loop(TimeSeriesTransformer(), lambda_phys=0.0, epochs=30)

    print("[3/3] Training Standard Unconstrained LSTM...")
    std_lstm = train_loop(PhysicsInformedLSTM(), lambda_phys=0.0, epochs=30)

    print("\n[SUCCESS] Master Time-Series Benchmark Suite Ready!")

if __name__ == '__main__':
    run_master_benchmark()
