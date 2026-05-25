class HydraulicsModule {
    constructor(options = {}) {
        this.gravity = options.gravity || 9.81;
        this.waterDensity = options.waterDensity || 1000;
        this.baseScourCoefficient = options.baseScourCoefficient || 0.01;
    }

    calculateFlowVelocity(waterFlow, channelWidth = 10) {
        if (waterFlow <= 0.01) return 0;
        const crossSectionalArea = channelWidth * 2;
        return waterFlow / crossSectionalArea;
    }

    calculateShearStress(flowVelocity, depth = 2) {
        if (flowVelocity <= 0) return 0;
        const frictionFactor = 0.03;
        return 0.5 * this.waterDensity * frictionFactor * flowVelocity * flowVelocity;
    }

    calculateScourForce(waterFlow, terrainPoint, options = {}) {
        if (waterFlow <= 0.01) {
            return {
                force: 0,
                velocity: 0,
                shearStress: 0,
                effectiveHardness: terrainPoint ? terrainPoint.hardness : 5
            };
        }

        const channelWidth = options.channelWidth || 10;
        const velocity = this.calculateFlowVelocity(waterFlow, channelWidth);
        const shearStress = this.calculateShearStress(velocity);
        
        let effectiveHardness = terrainPoint ? terrainPoint.hardness : 5;
        
        if (terrainPoint && terrainPoint.initialElevation !== undefined) {
            const erosionDepth = terrainPoint.initialElevation - terrainPoint.elevation;
            if (erosionDepth > 5) {
                const layerIndex = Math.floor((terrainPoint.x - 10) / 60);
                const isHardLayer = layerIndex % 2 === 0;
                effectiveHardness = isHardLayer ? 8 : 2;
            }
        }

        const hardnessFactor = 1 / Math.pow(effectiveHardness / 5, 1.2);
        const force = this.baseScourCoefficient * shearStress * hardnessFactor;

        return {
            force: force,
            velocity: velocity,
            shearStress: shearStress,
            effectiveHardness: effectiveHardness,
            waterFlow: waterFlow
        };
    }

    calculateWaterfallPlungeForce(waterFlow, fallHeight) {
        if (waterFlow <= 0.01 || fallHeight <= 0) return 0;
        
        const impactVelocity = Math.sqrt(2 * this.gravity * fallHeight);
        const momentum = this.waterDensity * waterFlow * impactVelocity;
        
        return momentum * this.baseScourCoefficient * 0.1;
    }

    calculateRetreatRate(scourForce) {
        if (scourForce <= 0) return 0;
        return Math.pow(scourForce / 100, 0.7) * 2;
    }

    getDiagnostics(waterFlow, terrainPoint) {
        const scourResult = this.calculateScourForce(waterFlow, terrainPoint);
        
        return {
            waterFlow: waterFlow,
            flowVelocity: scourResult.velocity,
            shearStress: scourResult.shearStress,
            scourForce: scourResult.force,
            rockHardness: scourResult.effectiveHardness,
            retreatRate: this.calculateRetreatRate(scourResult.force)
        };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = HydraulicsModule;
}
