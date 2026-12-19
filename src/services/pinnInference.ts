import model from '../data/pinn_lstm_model_weights.json'

type Matrix = number[][]
type Vector = number[]
type PIModel = {
  model_name: string
  framework: string
  source_file: string
  sequence_length: number
  weights: Record<string, Matrix | Vector>
  scaler: { X_min: Vector; X_max: Vector; y_min: number; y_scale: number; cap_limit_norm: number }
}
const trainedModel = model as unknown as PIModel

export interface PILSTMInferenceResult {
  predictedDemandKw: number
  rawPredictedDemandKw: number
  thermalLimitKw: number
  headroomRemainingKw: number
  isThermalTripRisk: boolean
  modelMetadata: { name: string; framework: string; sourceFile: string; sequenceLength: number }
}

function sigmoid(value: number) {
  return 1 / (1 + Math.exp(-value))
}

function linear(input: Vector, weight: Matrix, bias: Vector, activation?: (value: number) => number): Vector {
  return weight.map((row, i) => {
    const value = row.reduce((sum, w, j) => sum + w * input[j], bias[i])
    return activation ? activation(value) : value
  })
}

function runLstmLayer(sequence: Matrix, layer: 0 | 1): { sequence: Matrix; hidden: Vector } {
  const { weights } = trainedModel
  const inputWeight = weights[`lstm.weight_ih_l${layer}`] as Matrix
  const hiddenWeight = weights[`lstm.weight_hh_l${layer}`] as Matrix
  const inputBias = weights[`lstm.bias_ih_l${layer}`] as Vector
  const hiddenBias = weights[`lstm.bias_hh_l${layer}`] as Vector
  const hiddenSize = 64
  let hidden = Array<number>(hiddenSize).fill(0)
  let cell = Array<number>(hiddenSize).fill(0)
  const outputs: Matrix = []

  for (const input of sequence) {
    const inputGates = linear(input, inputWeight, inputBias)
    const hiddenGates = linear(hidden, hiddenWeight, hiddenBias)
    const nextHidden = Array<number>(hiddenSize)
    const nextCell = Array<number>(hiddenSize)
    for (let i = 0; i < hiddenSize; i++) {
      const inputGate = sigmoid(inputGates[i] + hiddenGates[i])
      const forgetGate = sigmoid(inputGates[hiddenSize + i] + hiddenGates[hiddenSize + i])
      const candidate = Math.tanh(inputGates[2 * hiddenSize + i] + hiddenGates[2 * hiddenSize + i])
      const outputGate = sigmoid(inputGates[3 * hiddenSize + i] + hiddenGates[3 * hiddenSize + i])
      nextCell[i] = forgetGate * cell[i] + inputGate * candidate
      nextHidden[i] = outputGate * Math.tanh(nextCell[i])
    }
    hidden = nextHidden
    cell = nextCell
    outputs.push(hidden)
  }

  return { sequence: outputs, hidden }
}

export function runPILSTMInference(sequence: Matrix): PILSTMInferenceResult {
  const { scaler } = trainedModel
  const normalized = sequence.map(row => row.map((value, column) => {
    const min = scaler.X_min[column]
    const max = scaler.X_max[column]
    return (value - min) / (max - min + 1e-8)
  }))
  const layer1 = runLstmLayer(normalized, 0)
  const layer2 = runLstmLayer(layer1.sequence, 1)
  const dense = weightsVector(layer2.hidden, 'fc.0.weight', 'fc.0.bias', Math.tanh)
  const output = weightsVector(dense, 'fc.2.weight', 'fc.2.bias')[0]
  const rawPredictedDemandKw = output * scaler.y_scale + scaler.y_min
  const thermalLimitKw = scaler.y_min + scaler.cap_limit_norm * scaler.y_scale
  const predictedDemandKw = Math.min(rawPredictedDemandKw, thermalLimitKw)
  const headroomRemainingKw = Math.max(0, thermalLimitKw - predictedDemandKw)

  return {
    predictedDemandKw: Math.round(predictedDemandKw * 10) / 10,
    rawPredictedDemandKw: Math.round(rawPredictedDemandKw * 10) / 10,
    thermalLimitKw,
    headroomRemainingKw: Math.round(headroomRemainingKw * 10) / 10,
    isThermalTripRisk: rawPredictedDemandKw > thermalLimitKw,
    modelMetadata: {
      name: trainedModel.model_name,
      framework: trainedModel.framework,
      sourceFile: trainedModel.source_file,
      sequenceLength: trainedModel.sequence_length,
    },
  }
}

function weightsVector(input: Vector, weightKey: 'fc.0.weight' | 'fc.2.weight', biasKey: 'fc.0.bias' | 'fc.2.bias', activation?: (value: number) => number): Vector {
  const weights = trainedModel.weights[weightKey] as Matrix
  const biases = trainedModel.weights[biasKey] as Vector
  return linear(input, weights, biases, activation)
}
