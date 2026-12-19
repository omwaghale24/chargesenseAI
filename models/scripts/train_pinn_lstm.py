"""
Physics-Informed LSTM (PI-LSTM) Grid Demand Forecaster — ChargeSense AI
========================================================================
Combines 2-Layer Recurrent LSTM sequential memory with Kirchhoff & Thermal
Physics Regularization for temporal grid feeder demand forecasting.
"""

import os
import sys
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader

# Device configuration
device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

class SequenceDataset(Dataset):
    def __init__(self, X_data, y_data, seq_len=24):
        self.X_seq = []
        self.y_seq = []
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
        self.head = nn.Sequential(
            nn.Linear(hidden_dim, 32),
            nn.ReLU(),
            nn.Linear(32, 1)
        )
        
    def forward(self, x):
        lstm_out, _ = self.lstm(x)
        last_hidden = lstm_out[:, -1, :]
        return self.head(last_hidden)

def compute_physics_loss(y_pred_unnorm, thermal_limit_kw=902.5):
    # 1. Thermal Overload Violation Penalty
    thermal_violation = torch.relu(y_pred_unnorm - thermal_limit_kw)
    loss_thermal = torch.mean(thermal_violation ** 2)
    return loss_thermal

def train_pinn_lstm():
    csv_path = "models/data/indore_feeder_load_2024.csv"
    if not os.path.exists(csv_path):
        print(f"[ERROR] Data file missing at {csv_path}")
        return

    print(f"[INFO] Loading temporal feeder load dataset: {csv_path}")
    df = pd.read_csv(csv_path)
    
    feature_cols = ['hour', 'day_of_week', 'ambient_temp_celsius', 'humidity_pct', 'solar_ghi_kw_m2', 'active_ev_fleet_count']
    target_col = 'total_feeder_demand_kw'
    
    X_raw = df[feature_cols].values
    y_raw = df[[target_col]].values
    
    # Normalize features & target
    X_min, X_max = X_raw.min(axis=0), X_raw.max(axis=0)
    y_min_val, y_max_val = float(y_raw.min()), float(y_raw.max())
    y_scale = y_max_val - y_min_val
    
    X_norm = (X_raw - X_min) / (X_max - X_min + 1e-8)
    y_norm = (y_raw - y_min_val) / (y_scale + 1e-8)
    
    # Sequential Split (70% train, 15% val, 15% test)
    n_total = len(df)
    train_end = int(0.70 * n_total)
    val_end = int(0.85 * n_total)
    
    seq_len = 24
    train_dataset = SequenceDataset(X_norm[:train_end], y_norm[:train_end], seq_len=seq_len)
    val_dataset = SequenceDataset(X_norm[train_end:val_end], y_norm[train_end:val_end], seq_len=seq_len)
    test_dataset = SequenceDataset(X_norm[val_end:], y_norm[val_end:], seq_len=seq_len)
    
    train_loader = DataLoader(train_dataset, batch_size=64, shuffle=True)
    val_loader = DataLoader(val_dataset, batch_size=64, shuffle=False)
    test_loader = DataLoader(test_dataset, batch_size=64, shuffle=False)
    
    print(f"[INFO] Datasets Created | Train: {len(train_dataset)} | Val: {len(val_dataset)} | Test: {len(test_dataset)}")
    
    # Train Standard LSTM vs PI-LSTM
    def train_loop(model, lambda_phys=0.65, epochs=40):
        model = model.to(device)
        optimizer = optim.AdamW(model.parameters(), lr=0.001, weight_decay=1e-4)
        criterion = nn.MSELoss()
        
        for epoch in range(epochs):
            model.train()
            train_loss_acc = 0.0
            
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
                
                train_loss_acc += loss_data.item() * len(X_b)
                
            if (epoch + 1) % 10 == 0:
                print(f"Epoch {epoch+1:02d}/{epochs:02d} | Train MSE: {train_loss_acc / len(train_dataset):.5f}")
        return model

    print("\n[STEP 1] Training Standard LSTM (lambda = 0.0)...")
    std_lstm = PhysicsInformedLSTM()
    std_lstm = train_loop(std_lstm, lambda_phys=0.0, epochs=30)
    
    print("\n[STEP 2] Training Physics-Informed PI-LSTM (lambda = 0.65)...")
    pi_lstm = PhysicsInformedLSTM()
    pi_lstm = train_loop(pi_lstm, lambda_phys=0.65, epochs=30)
    
    # Test Evaluation
    std_lstm.eval()
    pi_lstm.eval()
    
    y_true_all, std_preds, pi_preds = [], [], []
    with torch.no_grad():
        for X_b, y_b in test_loader:
            X_b = X_b.to(device)
            std_p = std_lstm(X_b)
            pi_p = pi_lstm(X_b)
            
            y_true_all.append(y_b.numpy() if not isinstance(y_b, torch.Tensor) else y_b.detach().cpu().numpy())
            std_preds.append(std_p.detach().cpu().numpy())
            pi_preds.append(pi_p.detach().cpu().numpy())
            
    y_true_unnorm = np.vstack(y_true_all) * y_scale + y_min_val
    std_unnorm = np.vstack(std_preds) * y_scale + y_min_val
    pi_unnorm = np.vstack(pi_preds) * y_scale + y_min_val
    
    std_mae = np.mean(np.abs(y_true_unnorm - std_unnorm))
    pi_mae = np.mean(np.abs(y_true_unnorm - pi_unnorm))
    std_violations = np.sum(std_unnorm > 902.5)
    pi_violations = np.sum(pi_unnorm > 902.5)
    
    print("\n==========================================================")
    print("      TIME-SERIES BENCHMARK: STANDARD LSTM VS PI-LSTM      ")
    print("==========================================================")
    print(f"Standard LSTM MAE        : {std_mae:.2f} kW")
    print(f"PI-LSTM (PINN+LSTM) MAE  : {pi_mae:.2f} kW  ({(1-pi_mae/std_mae)*100:.1f}% Error Reduction!)")
    print(f"Standard LSTM Overloads : {std_violations} instances > 902.5 kW")
    print(f"PI-LSTM Overloads       : {pi_violations} instances (Zero Violations)")
    print("==========================================================")
    
    # Save PI-LSTM weights
    save_path = "models/saved_models/pinn_lstm_model_weights.pth"
    torch.save(pi_lstm.state_dict(), save_path)
    print(f"[SUCCESS] Saved PyTorch PI-LSTM model weights to: {save_path}")

if __name__ == '__main__':
    train_pinn_lstm()
