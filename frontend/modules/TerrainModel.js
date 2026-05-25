class TerrainModel {
    constructor(options = {}) {
        this.width = options.width || 800;
        this.height = options.height || 500;
        this.layeredRocks = options.layeredRocks || false;
        this.points = [];
        this.waterfallPosition = 0;
        this.initialWaterfallPosition = 0;
        this.initialCanyonDepth = 0;
        
        this.initTerrain();
    }

    initTerrain() {
        const segments = 200;
        this.points = [];
        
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
            
            let hardness = 5;
            
            if (this.layeredRocks) {
                const layerIndex = Math.floor(x / 60);
                const isHardLayer = layerIndex % 2 === 0;
                hardness = isHardLayer ? 8 : 2;
                elevation += isHardLayer ? 15 : -10;
            } else {
                elevation += Math.sin(x * 0.05) * 5 + Math.sin(x * 0.02) * 8;
                hardness = 3 + Math.sin(x * 0.03) * 2;
            }
            
            this.points.push({
                x: x,
                elevation: elevation,
                hardness: hardness,
                initialElevation: elevation
            });
        }
        
        this.initialCanyonDepth = this.points[Math.floor(segments * 0.35)].elevation;
    }

    getPointAtPosition(x) {
        let closestPoint = this.points[0];
        let minDistance = Math.abs(x - closestPoint.x);
        
        for (const point of this.points) {
            const distance = Math.abs(x - point.x);
            if (distance < minDistance) {
                minDistance = distance;
                closestPoint = point;
            }
        }
        
        return closestPoint;
    }

    getErosionDepthAtPoint(point) {
        return point.initialElevation - point.elevation;
    }

    getWaterfallPoint() {
        return this.getPointAtPosition(this.waterfallPosition);
    }

    updateWaterfallPosition(delta) {
        const minPosition = this.width * 0.1;
        this.waterfallPosition = Math.max(minPosition, this.waterfallPosition - delta);
        return this.waterfallPosition;
    }

    getElevationProfile() {
        return this.points.map(p => ({
            x: p.x,
            elevation: p.elevation
        }));
    }

    reset() {
        this.initTerrain();
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = TerrainModel;
}
