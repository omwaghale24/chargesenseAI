import connectToDatabase from '../_utils/db.js';
import PredictionTelemetry from '../_models/PredictionTelemetry.js';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();

  await connectToDatabase();

  if (req.method === 'GET') {
    try {
      const { modelType, limit } = req.query;
      const filter = modelType ? { modelType } : {};
      const maxResults = Math.max(1, Math.min(Math.trunc(Number(limit)) || 100, 500));

      const logs = await PredictionTelemetry.find(filter)
        .sort({ timestamp: -1 })
        .limit(maxResults).lean();

      return res.status(200).json({
        success: true,
        count: logs.length,
        data: logs
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: 'Error retrieving telemetry data', error: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const body = req.body;

      // Support single telemetry entry or batch of 24h prediction records
      if (Array.isArray(body)) {
        const recordsToInsert = body.map((item) => ({
          ...item,
          timestamp: item.timestamp ? new Date(item.timestamp) : new Date(),
          dateStr: item.dateStr || new Date().toISOString().split('T')[0],
          hour: item.hour !== undefined ? item.hour : new Date().getHours(),
          createdAt: new Date()
        }));

        const inserted = await PredictionTelemetry.insertMany(recordsToInsert);
        return res.status(201).json({
          success: true,
          message: `Saved ${inserted.length} prediction telemetry records to MongoDB Atlas for next-day model retraining.`,
          count: inserted.length
        });
      } else {
        const item = body;
        const newRecord = await PredictionTelemetry.create({
          ...item,
          timestamp: item.timestamp ? new Date(item.timestamp) : new Date(),
          dateStr: item.dateStr || new Date().toISOString().split('T')[0],
          hour: item.hour !== undefined ? item.hour : new Date().getHours(),
          createdAt: new Date()
        });

        return res.status(201).json({
          success: true,
          message: 'Telemetry point saved to MongoDB Atlas',
          data: newRecord
        });
      }
    } catch (error: any) {
      console.error('Telemetry logging error:', error);
      return res.status(500).json({ success: false, message: 'Error logging telemetry data', error: error.message });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
