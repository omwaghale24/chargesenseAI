import fs from 'node:fs';
import path from 'node:path';
import gnnSitingResults from '../../src/data/gnn_siting_results.json' with { type: 'json' };
import piModel from '../../src/data/pinn_lstm_model_weights.json' with { type: 'json' };
import rlSchedule from '../../src/data/rl_optimal_tariff_schedule.json' with { type: 'json' };

type Matrix = number[][];
type Vector = number[];

interface PIModelJson {
  model_name: string;
  framework: string;
  architecture: string;
  source_file: string;
  sequence_length: number;
  weights: Record<string, Matrix | Vector>;
  scaler: {
    X_min: Vector;
    X_max: Vector;
    y_min: number;
    y_scale: number;
    cap_limit_norm: number;
  };
}

export interface GnnNodeRecord {
  substation_id: string;
  ward_name: string;
  pincode: number;
  latitude: number;
  longitude: number;
  transformer_capacity_kva: number;
  current_peak_load_kw: number;
  safety_headroom_kw: number;
  active_ev_density_count: number;
  solar_rooftop_potential_index: number;
  gnn_spatial_siting_score: number;
  gnn_siting_score: number;
  priority_tier: string;
  land_cost_inr_per_sqft?: number;
}

export interface RlScheduleRow {
  hour: number;
  time_slot: string;
  baseline_load_kw: number;
  shifted_load_kw: number;
  optimal_tariff_inr: number;
  action_policy: string;
  solar_available_kw?: number; // Internal RL state input only
  thermal_limit_kw: number;
  natural_load_kw: number;
  ev_natural_kw: number;
}

let cachedHourlyBaseLoad: number[] | null = null;

export function getPiLstmModel(): PIModelJson {
  return piModel as PIModelJson;
}

export function getGnnNodes(): GnnNodeRecord[] {
  return gnnSitingResults as GnnNodeRecord[];
}

export function getRlSchedule(): RlScheduleRow[] {
  return rlSchedule as RlScheduleRow[];
}

export function getCsvHourlyBaseLoad(): number[] {
  if (cachedHourlyBaseLoad) return cachedHourlyBaseLoad;
  // Derive 24-hour average baseline feeder load from models/data/indore_feeder_load_2024.csv when present
  const csvPath = path.join(process.cwd(), 'models', 'data', 'indore_feeder_load_2024.csv');
  if (fs.existsSync(csvPath)) {
    try {
      const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).filter(Boolean);
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const hourIdx = headers.findIndex((h) => h === 'hour' || h.includes('hour'));
      const loadIdx = headers.findIndex(
        (h) => h === 'baseline_load_kw' || h === 'base_load_kw' || h.includes('load')
      );
      if (hourIdx >= 0 && loadIdx >= 0) {
        const sums = new Array<number>(24).fill(0);
        const counts = new Array<number>(24).fill(0);
        for (let i = 1; i < lines.length; i++) {
          const cols = lines[i].split(',');
          const h = Number(cols[hourIdx]);
          const l = Number(cols[loadIdx]);
          if (Number.isInteger(h) && h >= 0 && h < 24 && Number.isFinite(l)) {
            sums[h] += l;
            counts[h] += 1;
          }
        }
        if (counts.some((c) => c > 0)) {
          cachedHourlyBaseLoad = sums.map((s, h) =>
            counts[h] > 0 ? Math.round((s / counts[h]) * 10) / 10 : 420
          );
          return cachedHourlyBaseLoad;
        }
      }
    } catch {
      // Fallback to RL schedule baseline_load_kw
    }
  }
  const rl = getRlSchedule();
  cachedHourlyBaseLoad = Array.from({ length: 24 }, (_, h) => {
    const row = rl.find((r) => r.hour === h);
    return row ? row.baseline_load_kw : 420;
  });
  return cachedHourlyBaseLoad;
}

function sigmoid(value: number) {
  return 1 / (1 + Math.exp(-value));
}

function linear(
  input: Vector,
  weight: Matrix,
  bias: Vector,
  activation?: (value: number) => number
): Vector {
  return weight.map((row, i) => {
    const value = row.reduce((sum, w, j) => sum + w * input[j], bias[i]);
    return activation ? activation(value) : value;
  });
}

function runLstmLayer(
  model: PIModelJson,
  sequence: Matrix,
  layer: 0 | 1
): { sequence: Matrix; hidden: Vector } {
  const { weights } = model;
  const inputWeight = weights[`lstm.weight_ih_l${layer}`] as Matrix;
  const hiddenWeight = weights[`lstm.weight_hh_l${layer}`] as Matrix;
  const inputBias = weights[`lstm.bias_ih_l${layer}`] as Vector;
  const hiddenBias = weights[`lstm.bias_hh_l${layer}`] as Vector;
  const hiddenSize = 64;
  let hidden = Array<number>(hiddenSize).fill(0);
  let cell = Array<number>(hiddenSize).fill(0);
  const outputs: Matrix = [];

  for (const input of sequence) {
    const inputGates = linear(input, inputWeight, inputBias);
    const hiddenGates = linear(hidden, hiddenWeight, hiddenBias);
    const nextHidden = Array<number>(hiddenSize);
    const nextCell = Array<number>(hiddenSize);
    for (let i = 0; i < hiddenSize; i++) {
      const inputGate = sigmoid(inputGates[i] + hiddenGates[i]);
      const forgetGate = sigmoid(inputGates[hiddenSize + i] + hiddenGates[hiddenSize + i]);
      const candidate = Math.tanh(inputGates[2 * hiddenSize + i] + hiddenGates[2 * hiddenSize + i]);
      const outputGate = sigmoid(inputGates[3 * hiddenSize + i] + hiddenGates[3 * hiddenSize + i]);
      nextCell[i] = forgetGate * cell[i] + inputGate * candidate;
      nextHidden[i] = outputGate * Math.tanh(nextCell[i]);
    }
    hidden = nextHidden;
    cell = nextCell;
    outputs.push(hidden);
  }

  return { sequence: outputs, hidden };
}

export function runPiLstmForecast(params: {
  sequence: Matrix;
  bookedLoadKw: number;
  baseLoadKw: number;
}) {
  const model = getPiLstmModel();
  const { scaler, weights } = model;
  const normalized = params.sequence.map((row) =>
    row.map((value, col) => (value - scaler.X_min[col]) / (scaler.X_max[col] - scaler.X_min[col] + 1e-8))
  );

  const layer1 = runLstmLayer(model, normalized, 0);
  const layer2 = runLstmLayer(model, layer1.sequence, 1);
  const dense = linear(
    layer2.hidden,
    weights['fc.0.weight'] as Matrix,
    weights['fc.0.bias'] as Vector,
    Math.tanh
  );
  const output = linear(dense, weights['fc.2.weight'] as Matrix, weights['fc.2.bias'] as Vector)[0];

  const rawPredictedDemandKw = output * scaler.y_scale + scaler.y_min;
  const thermalLimitKw = scaler.y_min + scaler.cap_limit_norm * scaler.y_scale;
  // Combine PI-LSTM feeder estimate with active booked charger load for operational monitoring
  const combinedEstimateKw = Math.round((Math.max(rawPredictedDemandKw, params.baseLoadKw) + params.bookedLoadKw) * 10) / 10;
  const isThermalTripRisk = combinedEstimateKw > thermalLimitKw;

  return {
    predictedLoadKw: Math.min(combinedEstimateKw, thermalLimitKw),
    rawPredictedLoadKw: combinedEstimateKw,
    thermalLimitKw: Math.round(thermalLimitKw * 10) / 10,
    headroomRemainingKw: Math.max(0, Math.round((thermalLimitKw - combinedEstimateKw) * 10) / 10),
    isThermalTripRisk,
    modelName: model.model_name,
    modelVersion: 'PI-LSTM-v2',
    architectureNote:
      'Artifact is PI-LSTM (2-layer LSTM + Dense tanh head); labelled PINN in product UI.',
  };
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function evaluateProposalWithGnn(input: {
  substationNode?: string;
  targetArea?: string;
  latitude?: number | null;
  longitude?: number | null;
  proposedCapacityKw: number;
  chargerCount: number;
}) {
  const nodes = getGnnNodes();
  let matched: GnnNodeRecord | undefined;
  let exactMatch = false;

  if (input.substationNode) {
    matched = nodes.find(
      (n) =>
        n.substation_id.toLowerCase() === input.substationNode!.trim().toLowerCase() ||
        n.ward_name.toLowerCase() === input.substationNode!.trim().toLowerCase()
    );
    if (matched) exactMatch = true;
  }

  if (!matched && input.latitude != null && input.longitude != null) {
    let bestDist = Infinity;
    for (const node of nodes) {
      const dist = haversineKm(input.latitude, input.longitude, node.latitude, node.longitude);
      if (dist < bestDist) {
        bestDist = dist;
        matched = node;
      }
    }
    if (bestDist <= 5) exactMatch = true;
  }

  const fallback = nodes[0];
  const ref = matched ?? fallback;
  const headroomPenalty =
    input.proposedCapacityKw > ref.safety_headroom_kw
      ? Math.min(25, ((input.proposedCapacityKw - ref.safety_headroom_kw) / 100) * 8)
      : 0;
  const score = Math.max(
    15,
    Math.min(99, Math.round((ref.gnn_siting_score - headroomPenalty) * 10) / 10)
  );

  let suitabilityStatus: 'HIGHLY_SUITABLE' | 'SUITABLE' | 'MODERATE' | 'CONSTRAINED' = 'SUITABLE';
  if (score >= 80) suitabilityStatus = 'HIGHLY_SUITABLE';
  else if (score >= 65) suitabilityStatus = 'SUITABLE';
  else if (score >= 45) suitabilityStatus = 'MODERATE';
  else suitabilityStatus = 'CONSTRAINED';

  return {
    modelVersion: 'GNN-Place-v3',
    suitabilityStatus,
    suitabilityScore: score,
    matchedSubstationId: ref.substation_id,
    matchedWard: ref.ward_name,
    gridConnections: `${ref.substation_id} (${ref.transformer_capacity_kva} kVA rated, ${ref.safety_headroom_kw} kW headroom)`,
    availabilityNotes:
      input.proposedCapacityKw <= ref.safety_headroom_kw
        ? `Sufficient feeder headroom (${ref.safety_headroom_kw} kW available for ${input.proposedCapacityKw} kW proposed load).`
        : `Proposed ${input.proposedCapacityKw} kW exceeds ${ref.safety_headroom_kw} kW current headroom; transformer upgrade or staggered scheduling advised.`,
    rationale: `GNN-Place-v3 spatial score ${score}/100 (${ref.priority_tier}) based on EV density (${ref.active_ev_density_count} active EVs nearby) and substation ${ref.substation_id} headroom.`,
    isIllustrative: !exactMatch,
  };
}

export function computeRlDynamicTariffs(params: {
  minPricePerKwh: number;
  hourlyBookedKw: number[];
  hourlyBaseKw: number[];
  feederCapacityKw: number;
}) {
  const rlSchedule = getRlSchedule();
  const minFloor = Math.max(4, params.minPricePerKwh || 10);

  return Array.from({ length: 24 }, (_, hour) => {
    const rlRow = rlSchedule.find((r) => r.hour === hour) ?? rlSchedule[hour % rlSchedule.length];
    const baseKw = params.hourlyBaseKw[hour] ?? rlRow?.baseline_load_kw ?? 420;
    const bookedKw = params.hourlyBookedKw[hour] ?? 0;
    const predictedLoadKw = Math.round((baseKw + bookedKw) * 10) / 10;
    const demandRatio = Math.min(1.2, predictedLoadKw / Math.max(1, params.feederCapacityKw));

    // Morning hours (05:00-11:00) stay near minimum floor when demand is low; 5-10 pm (17-22) peak scales upward
    const isPeakWindow = hour >= 17 && hour <= 22;
    const isMorningWindow = hour >= 5 && hour <= 11;

    let multiplier = 1 + Math.max(0, demandRatio - 0.35) * 0.75;
    if (isPeakWindow) {
      multiplier += 0.25 + demandRatio * 0.2;
    } else if (isMorningWindow && demandRatio < 0.65) {
      multiplier = Math.min(multiplier, 1.08);
    }

    // Blend with DQN-Tariff-v3 exported optimal tariff ratio while strictly enforcing minFloor
    const rlRefRatio = rlRow ? rlRow.optimal_tariff_inr / 11.0 : 1.0;
    const blendedMultiplier = Math.max(1.0, (multiplier * 0.65 + rlRefRatio * 0.35));
    const recommendedPricePerKwh = Math.max(
      minFloor,
      Math.round(minFloor * blendedMultiplier * 100) / 100
    );

    return {
      hour,
      timeSlot: `${String(hour).padStart(2, '0')}:00`,
      baseMinPricePerKwh: minFloor,
      recommendedPricePerKwh,
      predictedLoadKw,
      bookedLoadKw: bookedKw,
      feederCapacityKw: params.feederCapacityKw,
      demandRatio: Math.round(demandRatio * 1000) / 1000,
      // Retained internally only for model provenance
      solarIrradianceInput: rlRow?.solar_available_kw ?? 0,
      modelVersion: 'DQN-Tariff-v3',
    };
  });
}
