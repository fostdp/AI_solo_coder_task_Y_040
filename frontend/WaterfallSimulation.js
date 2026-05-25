class WaterfallSimulation {
    constructor(options = {}) {
        this.width = options.width !== undefined ? options.width : 800;
        this.height = options.height !== undefined ? options.height : 500;
        this.waterFlow = options.waterFlow !== undefined ? options.waterFlow : 5;
        this.rockHardness = options.rockHardness !== undefined ? options.rockHardness : 5;
        this.layeredRocks = options.layeredRocks || false;
        this.time = 0;
        
        const TM = options.TerrainModel || (typeof TerrainModel !== 'undefined' ? TerrainModel : null);
        const HM = options.HydraulicsModule || (typeof HydraulicsModule !== 'undefined' ? HydraulicsModule : null);
        const EM = options.ErosionModule || (typeof ErosionModule !== 'undefined' ? ErosionModule : null);
        
        if (TM) {
            this.terrain = new TM({
                width: this.width,
                height: this.height,
                layeredRocks: this.layeredRocks
            });
        }
        
        if (HM) {
            this.hydraulics = new HM();
        }
        
        if (EM) {
            this.erosion = new EM();
        }
        
        this.lastHydraulicsResult = null;
        this.lastErosionResult = null;
    }

    step(dt = 1) {
        if (this.waterFlow <= 0.01) {
            this.time += dt;
            return {
                retreatAmount: 0,
                erosionRate: 0,
                scourForce: 0,
                time: this.time
            };
        }

        const waterfallPoint = this.terrain.getWaterfallPoint();
        
        this.lastHydraulicsResult = this.hydraulics.calculateScourForce(
            this.waterFlow,
            waterfallPoint
        );
        
        this.lastErosionResult = this.erosion.applyErosionStep(
            this.terrain,
            this.lastHydraulicsResult,
            dt
        );
        
        this.time += dt;

        return {
            retreatAmount: this.lastErosionResult.retreatAmount,
            erosionRate: this.lastErosionResult.retreatAmount / dt,
            scourForce: this.lastHydraulicsResult.force,
            effectiveHardness: this.lastHydraulicsResult.effectiveHardness,
            time: this.time
        };
    }

    calculateErosionRate() {
        if (this.waterFlow <= 0.01) return 0;
        
        const waterfallPoint = this.terrain.getWaterfallPoint();
        const hydraulicsResult = this.hydraulics.calculateScourForce(this.waterFlow, waterfallPoint);
        
        const scourForce = hydraulicsResult.force;
        return scourForce > 0 ? Math.pow(scourForce / 100, 0.7) * 2 : 0;
    }

    getTerrainData() {
        return this.terrain.getElevationProfile();
    }

    getStats() {
        const retreatDistance = this.terrain.initialWaterfallPosition - this.terrain.waterfallPosition;
        const canyonPoint = this.terrain.points.find(p => p.x >= this.terrain.waterfallPosition + 50);
        const canyonDepth = canyonPoint ? this.terrain.initialCanyonDepth - canyonPoint.elevation : 0;
        
        return {
            time: this.time,
            retreatDistance: Math.max(0, retreatDistance),
            canyonDepth: Math.max(0, canyonDepth),
            erosionRate: this.calculateErosionRate()
        };
    }

    get waterfallPosition() {
        return this.terrain.waterfallPosition;
    }

    get points() {
        return this.terrain.points;
    }

    reset() {
        this.time = 0;
        this.terrain.reset();
        this.lastHydraulicsResult = null;
        this.lastErosionResult = null;
    }

    setWaterFlow(value) {
        this.waterFlow = value;
    }

    setRockHardness(value) {
        this.rockHardness = value;
    }

    getDiagnostics() {
        const waterfallPoint = this.terrain.getWaterfallPoint();
        
        return {
            hydraulics: this.hydraulics.getDiagnostics(this.waterFlow, waterfallPoint),
            erosion: this.lastErosionResult,
            terrain: {
                waterfallPosition: this.terrain.waterfallPosition,
                erosionDepth: this.terrain.getErosionDepthAtPoint(waterfallPoint)
            },
            time: this.time
        };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    const TerrainModel = require('./modules/TerrainModel.js');
    const HydraulicsModule = require('./modules/HydraulicsModule.js');
    const ErosionModule = require('./modules/ErosionModule.js');
    
    module.exports = {
        WaterfallSimulation,
        TerrainModel,
        HydraulicsModule,
        ErosionModule
    };
}
