class AdaptiveSampling {
  constructor(options = {}) {
    this.minPositionThreshold = options.minPositionThreshold || 0.3;
    this.maxPositionThreshold = options.maxPositionThreshold || 2;
    this.minTimeInterval = options.minTimeInterval || 1;
    this.maxTimeInterval = options.maxTimeInterval || 30;
    this.velocityWindowSize = options.velocityWindowSize || 5;
    
    this.positionHistory = [];
    this.lastSampledPosition = null;
    this.lastSampledTime = 0;
    this.sampleCount = 0;
  }

  calculateInstantaneousVelocity(currentPosition, currentTime) {
    if (this.positionHistory.length < 2) {
      return 0;
    }

    const recentPoints = this.positionHistory.slice(-this.velocityWindowSize);
    if (recentPoints.length < 2) {
      return 0;
    }

    const firstPoint = recentPoints[0];
    const lastPoint = recentPoints[recentPoints.length - 1];
    
    const deltaPosition = Math.abs(firstPoint.position - lastPoint.position);
    const deltaTime = Math.abs(lastPoint.time - firstPoint.time);
    
    if (deltaTime <= 0) return 0;
    
    return deltaPosition / deltaTime;
  }

  calculateAdaptiveInterval(velocity) {
    const normalizedVelocity = Math.min(Math.max(velocity, 0), 10);
    
    if (normalizedVelocity <= 0.001) {
      return this.maxTimeInterval;
    }
    
    const velocityFactor = 1 - (normalizedVelocity / 10);
    const interval = this.minTimeInterval + 
      velocityFactor * (this.maxTimeInterval - this.minTimeInterval);
    
    return Math.max(this.minTimeInterval, Math.min(this.maxTimeInterval, interval));
  }

  shouldSample(currentPosition, currentTime) {
    this.positionHistory.push({
      position: currentPosition,
      time: currentTime
    });
    
    if (this.positionHistory.length > this.velocityWindowSize * 2) {
      this.positionHistory.shift();
    }

    if (this.lastSampledPosition === null) {
      this.lastSampledPosition = currentPosition;
      this.lastSampledTime = currentTime;
      this.sampleCount++;
      return {
        shouldSample: true,
        reason: 'first_sample',
        velocity: 0,
        adaptiveInterval: this.minTimeInterval
      };
    }

    const positionDelta = Math.abs(currentPosition - this.lastSampledPosition);
    const timeDelta = currentTime - this.lastSampledTime;
    const velocity = this.calculateInstantaneousVelocity(currentPosition, currentTime);
    const adaptiveInterval = this.calculateAdaptiveInterval(velocity);

    if (positionDelta >= this.maxPositionThreshold) {
      this.lastSampledPosition = currentPosition;
      this.lastSampledTime = currentTime;
      this.sampleCount++;
      return {
        shouldSample: true,
        reason: 'position_threshold_exceeded',
        velocity,
        adaptiveInterval,
        positionDelta
      };
    }

    if (timeDelta >= this.maxTimeInterval) {
      this.lastSampledPosition = currentPosition;
      this.lastSampledTime = currentTime;
      this.sampleCount++;
      return {
        shouldSample: true,
        reason: 'max_time_interval',
        velocity,
        adaptiveInterval,
        timeDelta
      };
    }

    if (velocity > 0.3) {
      if (timeDelta >= this.minTimeInterval) {
        this.lastSampledPosition = currentPosition;
        this.lastSampledTime = currentTime;
        this.sampleCount++;
        return {
          shouldSample: true,
          reason: 'high_velocity_rapid_sampling',
          velocity,
          adaptiveInterval,
          positionDelta,
          timeDelta
        };
      }
    } else if (velocity > 0.1) {
      if (timeDelta >= Math.min(adaptiveInterval, 5)) {
        this.lastSampledPosition = currentPosition;
        this.lastSampledTime = currentTime;
        this.sampleCount++;
        return {
          shouldSample: true,
          reason: 'medium_velocity_sampling',
          velocity,
          adaptiveInterval,
          positionDelta,
          timeDelta
        };
      }
    }

    if (positionDelta >= this.minPositionThreshold && timeDelta >= adaptiveInterval) {
      this.lastSampledPosition = currentPosition;
      this.lastSampledTime = currentTime;
      this.sampleCount++;
      return {
        shouldSample: true,
        reason: 'adaptive_interval',
        velocity,
        adaptiveInterval,
        positionDelta,
        timeDelta
      };
    }

    return {
      shouldSample: false,
      reason: 'no_threshold_met',
      velocity,
      adaptiveInterval,
      positionDelta,
      timeDelta
    };
  }

  getCompressionQuality() {
    if (this.sampleCount < 2) return null;
    
    const positions = this.positionHistory.map(p => p.position);
    const times = this.positionHistory.map(p => p.time);
    
    return {
      sampleCount: this.sampleCount,
      totalDataPoints: this.positionHistory.length,
      compressionRatio: this.positionHistory.length / Math.max(1, this.sampleCount),
      positionRange: {
        min: Math.min(...positions),
        max: Math.max(...positions)
      },
      timeRange: {
        min: Math.min(...times),
        max: Math.max(...times)
      }
    };
  }

  optimizeTerrainPoints(terrainData, targetPoints = 100) {
    if (terrainData.length <= targetPoints) {
      return terrainData;
    }

    const points = [...terrainData];
    points.sort((a, b) => a.x - b.x);
    
    const result = [points[0]];
    let lastAddedIndex = 0;
    
    for (let i = 1; i < points.length - 1; i++) {
      const prev = result[result.length - 1];
      const curr = points[i];
      const next = points[i + 1];
      
      const curvature = Math.abs(
        (curr.elevation - prev.elevation) / (curr.x - prev.x) -
        (next.elevation - curr.elevation) / (next.x - curr.x)
      );
      
      const curvatureThreshold = 0.05;
      
      if (curvature > curvatureThreshold) {
        result.push(curr);
        lastAddedIndex = i;
      }
    }
    
    result.push(points[points.length - 1]);
    
    if (result.length > targetPoints * 1.5) {
      const step = Math.ceil(result.length / targetPoints);
      return result.filter((_, i) => i % step === 0 || i === result.length - 1);
    }
    
    return result;
  }

  reset() {
    this.positionHistory = [];
    this.lastSampledPosition = null;
    this.lastSampledTime = 0;
    this.sampleCount = 0;
  }
}

module.exports = AdaptiveSampling;
