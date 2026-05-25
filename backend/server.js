const express = require('express');
const cors = require('cors');
const path = require('path');
const { saveParameters, saveTerrainSnapshot, getParameters, getTerrainSnapshots } = require('./database');
const AdaptiveSampling = require('./adaptiveSampling');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

const samplingSessions = new Map();

function getOrCreateSamplingSession(parameterId) {
  if (!samplingSessions.has(parameterId)) {
    samplingSessions.set(parameterId, new AdaptiveSampling({
      minPositionThreshold: 0.3,
      maxPositionThreshold: 2,
      minTimeInterval: 1,
      maxTimeInterval: 30
    }));
  }
  return samplingSessions.get(parameterId);
}

app.post('/api/parameters', async (req, res) => {
  const { waterFlow, rockHardness } = req.body;
  try {
    const id = await saveParameters(waterFlow, rockHardness);
    res.json({ success: true, id });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/parameters', async (req, res) => {
  try {
    const params = await getParameters();
    res.json({ success: true, data: params });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/snapshots', async (req, res) => {
  const { parameterId, timeStep, terrainData, waterfallPosition, optimizePoints = true } = req.body;
  try {
    const sampler = getOrCreateSamplingSession(parameterId);
    
    const samplingDecision = sampler.shouldSample(waterfallPosition, timeStep);
    
    if (!samplingDecision.shouldSample) {
      return res.json({ 
        success: true, 
        skipped: true,
        reason: samplingDecision.reason,
        velocity: samplingDecision.velocity,
        adaptiveInterval: samplingDecision.adaptiveInterval
      });
    }
    
    let processedTerrain = terrainData;
    if (optimizePoints) {
      processedTerrain = sampler.optimizeTerrainPoints(terrainData, 100);
    }
    
    const id = await saveTerrainSnapshot(parameterId, timeStep, processedTerrain, waterfallPosition);
    
    res.json({ 
      success: true, 
      id,
      samplingReason: samplingDecision.reason,
      velocity: samplingDecision.velocity,
      originalPointCount: terrainData.length,
      optimizedPointCount: processedTerrain.length
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/snapshots/:parameterId', async (req, res) => {
  const { parameterId } = req.params;
  try {
    const snapshots = await getTerrainSnapshots(parameterId);
    res.json({ success: true, data: snapshots });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/sampling/:parameterId/reset', (req, res) => {
  const { parameterId } = req.params;
  try {
    if (samplingSessions.has(parameterId)) {
      samplingSessions.get(parameterId).reset();
    }
    res.json({ success: true, message: 'Sampling session reset' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/sampling/:parameterId/status', (req, res) => {
  const { parameterId } = req.params;
  try {
    const sampler = getOrCreateSamplingSession(parameterId);
    const quality = sampler.getCompressionQuality();
    res.json({ 
      success: true, 
      data: {
        hasActiveSession: samplingSessions.has(parameterId),
        qualityMetrics: quality,
        config: {
          minPositionThreshold: sampler.minPositionThreshold,
          maxPositionThreshold: sampler.maxPositionThreshold,
          minTimeInterval: sampler.minTimeInterval,
          maxTimeInterval: sampler.maxTimeInterval
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
