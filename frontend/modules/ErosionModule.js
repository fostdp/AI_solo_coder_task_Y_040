class ErosionModule {
    constructor(options = {}) {
        this.canyonErosionCoefficient = options.canyonErosionCoefficient || 0.5;
        this.plungeErosionCoefficient = options.plungeErosionCoefficient || 0.3;
        this.MIN_FLOW_THRESHOLD = options.minFlowThreshold || 0.01;
        this.validationErrors = [];
    }

    validateWaterFlow(waterFlow) {
        if (waterFlow === undefined || waterFlow === null) {
            return { valid: false, error: 'water_flow_undefined', message: '水流量参数未定义' };
        }
        if (typeof waterFlow !== 'number') {
            return { valid: false, error: 'water_flow_not_number', message: '水流量必须是数值类型' };
        }
        if (waterFlow < 0) {
            return { valid: false, error: 'water_flow_negative', message: '水流量不能为负值' };
        }
        if (waterFlow < this.MIN_FLOW_THRESHOLD) {
            return { valid: false, error: 'water_flow_below_threshold', message: '水流量低于侵蚀阈值', isThreshold: true };
        }
        return { valid: true, message: '水流存在，侵蚀可进行' };
    }

    validateErosionInputs(terrainModel, hydraulicsResult, dt) {
        this.validationErrors = [];
        
        const flowValidation = this.validateWaterFlow(hydraulicsResult.waterFlow);
        if (!flowValidation.valid) {
            this.validationErrors.push(flowValidation);
        }
        
        if (!terrainModel) {
            this.validationErrors.push({ valid: false, error: 'terrain_model_missing', message: '地形模型未提供' });
        }
        
        if (dt <= 0) {
            this.validationErrors.push({ valid: false, error: 'invalid_time_step', message: '时间步长必须为正值' });
        }
        
        const scourForce = hydraulicsResult.force || hydraulicsResult.scourForce || 0;
        if (scourForce <= 0 && flowValidation.valid) {
            this.validationErrors.push({ valid: false, error: 'scour_force_zero', message: '冲刷力为零，无有效侵蚀' });
        }
        
        return this.validationErrors.length === 0 ? 
            { valid: true } : 
            { valid: false, errors: this.validationErrors };
    }

    canErode(waterFlow) {
        const validation = this.validateWaterFlow(waterFlow);
        return validation.valid;
    }

    applyHeadcutErosion(terrainModel, retreatAmount, dt, waterFlow) {
        const flowValidation = this.validateWaterFlow(waterFlow);
        if (!flowValidation.valid && !flowValidation.isThreshold) {
            return 0;
        }
        
        if (retreatAmount <= 0 || dt <= 0) return 0;
        
        const newPosition = terrainModel.updateWaterfallPosition(retreatAmount);
        return retreatAmount;
    }

    applyCanyonDeepening(terrainModel, scourForce, dt, waterFlow) {
        const flowValidation = this.validateWaterFlow(waterFlow);
        if (!flowValidation.valid && !flowValidation.isThreshold) {
            return;
        }
        
        if (scourForce <= 0 || dt <= 0) return;
        
        const width = terrainModel.width;
        const waterfallPosition = terrainModel.waterfallPosition;
        const minElevation = terrainModel.height * 0.2;
        const erosionPerUnitForce = this.canyonErosionCoefficient * dt;

        for (let i = 0; i < terrainModel.points.length; i++) {
            const point = terrainModel.points[i];
            
            if (point.x > waterfallPosition && point.x < width * 0.9) {
                const distanceFromFall = point.x - waterfallPosition;
                const distanceFactor = Math.max(0, 1 - distanceFromFall / (width * 0.4));
                
                let effectiveHardness = point.hardness;
                const erosionDepth = point.initialElevation - point.elevation;
                if (erosionDepth > 8) {
                    const layerIndex = Math.floor((point.x - 10) / 60);
                    const isHardLayer = layerIndex % 2 === 0;
                    effectiveHardness = isHardLayer ? 8 : 2;
                }
                
                const hardnessFactor = 1 / Math.pow(effectiveHardness / 5, 1.2);
                const canyonErosion = scourForce * erosionPerUnitForce * distanceFactor * hardnessFactor;
                
                point.elevation = Math.max(minElevation, point.elevation - canyonErosion);
            }
            
            if (Math.abs(point.x - waterfallPosition) < 20) {
                let effectiveHardness = point.hardness;
                const erosionDepth = point.initialElevation - point.elevation;
                if (erosionDepth > 5) {
                    const layerIndex = Math.floor((point.x - 10) / 60);
                    const isHardLayer = layerIndex % 2 === 0;
                    effectiveHardness = isHardLayer ? 8 : 2;
                }
                
                const hardnessFactor = 1 / Math.pow(effectiveHardness / 5, 1.2);
                const plungeErosion = scourForce * this.plungeErosionCoefficient * dt * hardnessFactor;
                
                point.elevation = Math.max(terrainModel.height * 0.25, point.elevation - plungeErosion);
            }
        }
    }

    applyErosionStep(terrainModel, hydraulicsResult, dt, waterFlow = null) {
        const actualFlow = waterFlow !== null ? waterFlow : hydraulicsResult.waterFlow;
        
        const validation = this.validateErosionInputs(terrainModel, { ...hydraulicsResult, waterFlow: actualFlow }, dt);
        if (!validation.valid) {
            const thresholdError = validation.errors.find(e => e.isThreshold);
            return {
                retreatAmount: 0,
                canyonDeepening: 0,
                effectiveScourForce: 0,
                eroded: false,
                validationErrors: validation.errors,
                reason: thresholdError ? thresholdError.message : validation.errors[0]?.message
            };
        }

        const scourForce = hydraulicsResult.force || hydraulicsResult.scourForce || 0;
        
        if (scourForce <= 0 || dt <= 0) {
            return {
                retreatAmount: 0,
                canyonDeepening: 0,
                effectiveScourForce: 0,
                eroded: false,
                reason: 'insufficient_scour_force'
            };
        }

        const retreatRate = Math.pow(scourForce / 100, 0.7) * 2;
        const retreatAmount = retreatRate * dt;
        
        const actualRetreat = this.applyHeadcutErosion(terrainModel, retreatAmount, dt, actualFlow);
        
        this.applyCanyonDeepening(terrainModel, scourForce, dt, actualFlow);

        return {
            retreatAmount: actualRetreat,
            canyonDeepening: actualRetreat * 0.3,
            effectiveScourForce: scourForce,
            eroded: actualRetreat > 0,
            waterFlowValidated: actualFlow
        };
    }

    getLastValidationErrors() {
        return [...this.validationErrors];
    }

    getErosionDiagnostics(terrainModel, hydraulicsResult, dt) {
        const scourForce = hydraulicsResult.force || hydraulicsResult.scourForce || 0;
        const retreatRate = scourForce > 0 ? Math.pow(scourForce / 100, 0.7) * 2 : 0;
        
        return {
            scourForce: scourForce,
            retreatRatePerStep: retreatRate,
            estimatedRetreatPerYear: retreatRate * 2,
            canyonErosionCoefficient: this.canyonErosionCoefficient
        };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = ErosionModule;
}
