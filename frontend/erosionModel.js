class ErosionModel {
    constructor(options = {}) {
        this.width = options.width !== undefined ? options.width : 800;
        this.height = options.height !== undefined ? options.height : 500;
        this.waterFlow = options.waterFlow !== undefined ? options.waterFlow : 5;
        this.rockHardness = options.rockHardness !== undefined ? options.rockHardness : 5;
        this.layeredRocks = options.layeredRocks || false;
        
        this.terrain = [];
        this.waterfallPosition = 0;
        this.initialWaterfallPosition = 0;
        this.initialCanyonDepth = 0;
        this.time = 0;
        
        this.initTerrain();
    }

    initTerrain() {
        const segments = 200;
        this.terrain = [];
        
        for (let i = 0; i < segments; i++) {
            const x = (i / segments) * this.width;
            let elevation;
            
            if (x < this.width * 0.3) {
                elevation = this.height * 0.3;
            } else if (x < this.width * 0.35) {
                const t = (x - this.width * 0.3) / (this.width * 0.05);
                elevation = this.height * (0.3 + t * 0.4);
                this.waterfallPosition = this.width * 0.35;
                this.initialWaterfallPosition = this.waterfallPosition;
            } else {
                elevation = this.height * 0.7;
            }
            
            let rockLayer = 0;
            let hardness = this.rockHardness;
            
            if (this.layeredRocks) {
                const layerIndex = Math.floor(x / 60);
                const isHardLayer = layerIndex % 2 === 0;
                
                if (isHardLayer) {
                    hardness = 8;
                    rockLayer = 15;
                } else {
                    hardness = 2;
                    rockLayer = -10;
                }
            } else {
                rockLayer = Math.sin(x * 0.05) * 5 + Math.sin(x * 0.02) * 8;
                hardness = 3 + Math.sin(x * 0.03) * 2;
            }
            
            this.terrain.push({
                x: x,
                elevation: elevation + rockLayer,
                hardness: hardness
            });
        }
        
        this.initialCanyonDepth = this.terrain[Math.floor(segments * 0.35)].elevation;
    }

    calculateErosionRate() {
        const flowFactor = Math.pow(this.waterFlow / 5, 1.5);
        const hardnessFactor = 1 / Math.pow(this.rockHardness / 5, 1.2);
        const baseRate = 0.5;
        
        return baseRate * flowFactor * hardnessFactor;
    }

    step(dt = 1) {
        if (this.waterFlow <= 0.01) {
            this.time += dt;
            return {
                retreatAmount: 0,
                erosionRate: 0,
                baseErosionRate: 0,
                localHardness: this.rockHardness,
                time: this.time
            };
        }
        
        const baseErosionRate = this.calculateErosionRate();
        
        let localHardness = this.rockHardness;
        const waterfallIndex = this.terrain.findIndex(p => p.x >= this.waterfallPosition);
        if (waterfallIndex >= 0 && this.terrain[waterfallIndex]) {
            const currentPoint = this.terrain[waterfallIndex];
            const erosionDepth = this.initialCanyonDepth - currentPoint.elevation;
            const layerThreshold = 5;
            
            if (erosionDepth > layerThreshold && this.layeredRocks) {
                const layerIndex = Math.floor((this.waterfallPosition - 10) / 60);
                const nextLayerHard = layerIndex % 2 === 0;
                localHardness = nextLayerHard ? 8 : 2;
            } else {
                localHardness = currentPoint.hardness;
            }
        }
        
        const localHardnessFactor = 1 / Math.pow(localHardness / 5, 1.2);
        const actualErosionRate = baseErosionRate * localHardnessFactor;
        
        const retreatAmount = actualErosionRate * dt * 2;
        this.waterfallPosition = Math.max(this.width * 0.1, this.waterfallPosition - retreatAmount);
        
        for (let i = 0; i < this.terrain.length; i++) {
            const point = this.terrain[i];
            let pointHardness = point.hardness;
            
            if (this.layeredRocks) {
                const erosionDepthAtPoint = this.initialCanyonDepth - point.elevation;
                if (erosionDepthAtPoint > 8) {
                    const layerIndex = Math.floor((point.x - 10) / 60);
                    const nextLayerHard = layerIndex % 2 === 0;
                    pointHardness = nextLayerHard ? 8 : 2;
                }
            }
            
            const pointHardnessFactor = 1 / Math.pow(pointHardness / 5, 1.2);
            
            if (point.x > this.waterfallPosition && point.x < this.width * 0.9) {
                const distanceFromFall = point.x - this.waterfallPosition;
                const distanceFactor = Math.max(0, 1 - distanceFromFall / (this.width * 0.4));
                const canyonErosion = baseErosionRate * dt * distanceFactor * 0.5 * pointHardnessFactor;
                point.elevation = Math.max(this.height * 0.2, point.elevation - canyonErosion);
            }
            
            if (Math.abs(point.x - this.waterfallPosition) < 20) {
                point.elevation = Math.max(this.height * 0.25, 
                    point.elevation - baseErosionRate * dt * 0.3 * pointHardnessFactor);
            }
        }
        
        this.time += dt;
        
        return {
            retreatAmount,
            erosionRate: actualErosionRate,
            baseErosionRate,
            localHardness,
            time: this.time
        };
    }

    getTerrainData() {
        return this.terrain.map(p => ({
            x: p.x,
            elevation: p.elevation
        }));
    }

    getStats() {
        const retreatDistance = this.initialWaterfallPosition - this.waterfallPosition;
        const currentCanyonPoint = this.terrain.find(p => p.x >= this.waterfallPosition + 50);
        const canyonDepth = currentCanyonPoint ? this.initialCanyonDepth - currentCanyonPoint.elevation : 0;
        
        return {
            time: this.time,
            retreatDistance: Math.max(0, retreatDistance),
            canyonDepth: Math.max(0, canyonDepth),
            erosionRate: this.calculateErosionRate()
        };
    }

    reset() {
        this.time = 0;
        this.initTerrain();
    }

    setWaterFlow(value) {
        this.waterFlow = value;
    }

    setRockHardness(value) {
        this.rockHardness = value;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = ErosionModel;
}
