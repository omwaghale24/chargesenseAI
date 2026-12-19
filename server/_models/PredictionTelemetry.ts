import mongoose, { Schema } from 'mongoose';

export interface IPredictionTelemetry {
  modelType: 'PINN_FORECAST' | 'RL_DQN_TARIFF' | 'GNN_SITING' | 'FEEDER_TELEMETRY' | 'V2G_ARBITRAGE';
  timestamp: Date;
  dateStr: string;
  hour: number;
  
  // Numerical fields for Grid & PINN
  feederId?: string;
  substationName?: string;
  temperatureC?: number;
  actualLoadKw?: number;
  baselineLoadKw?: number;
  pinnForecastKw?: number;
  standardDnnKw?: number;
  solarGenerationKw?: number;
  thermalCapacityKw?: number;
  physicsResidualLoss?: number;
  thermalViolationFlag?: boolean;
  
  // Numerical fields for RL Scheduling
  baseTariffInr?: number;
  solarDiscountInr?: number;
  peakSurgeInr?: number;
  finalDynamicTariffInr?: number;
  evLoadShiftedKw?: number;
  gridStressIndex?: number;
  
  // Numerical fields for GNN Placement
  nodeRank?: number;
  gnnSitingScore?: number;
  degreeCentrality?: number;
  connectivityScore?: number;
  trafficDensityIndex?: number;
  
  metadata?: Record<string, any>;
  createdAt: Date;
}

const PredictionTelemetrySchema = new Schema<IPredictionTelemetry>({
  modelType: { 
    type: String, 
    enum: ['PINN_FORECAST', 'RL_DQN_TARIFF', 'GNN_SITING', 'FEEDER_TELEMETRY', 'V2G_ARBITRAGE'], 
    required: true 
  },
  timestamp: { type: Date, default: Date.now, index: true },
  dateStr: { type: String, required: true },
  hour: { type: Number, required: true },
  
  feederId: { type: String },
  substationName: { type: String },
  temperatureC: { type: Number },
  actualLoadKw: { type: Number },
  baselineLoadKw: { type: Number },
  pinnForecastKw: { type: Number },
  standardDnnKw: { type: Number },
  solarGenerationKw: { type: Number },
  thermalCapacityKw: { type: Number, default: 902.5 },
  physicsResidualLoss: { type: Number },
  thermalViolationFlag: { type: Boolean, default: false },
  
  baseTariffInr: { type: Number },
  solarDiscountInr: { type: Number },
  peakSurgeInr: { type: Number },
  finalDynamicTariffInr: { type: Number },
  evLoadShiftedKw: { type: Number },
  gridStressIndex: { type: Number },
  
  nodeRank: { type: Number },
  gnnSitingScore: { type: Number },
  degreeCentrality: { type: Number },
  connectivityScore: { type: Number },
  trafficDensityIndex: { type: Number },
  
  metadata: { type: Schema.Types.Mixed },
  createdAt: { type: Date, default: Date.now },
});

PredictionTelemetrySchema.index({ modelType: 1, timestamp: -1 });

export default (mongoose.models.PredictionTelemetry as mongoose.Model<IPredictionTelemetry> | undefined) ?? mongoose.model<IPredictionTelemetry>('PredictionTelemetry', PredictionTelemetrySchema);
