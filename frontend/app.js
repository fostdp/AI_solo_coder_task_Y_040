class WaterfallVisualizer {
    constructor() {
        this.canvas = document.getElementById('waterfallCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.model = new WaterfallSimulation({ width: this.canvas.width, height: this.canvas.height });
        
        this.isRunning = false;
        this.animationId = null;
        this.parameterId = null;
        this.saveCounter = 0;
        this.lastSnapshotPosition = null;
        this.lastSnapshotTime = 0;
        this.MIN_POSITION_THRESHOLD = 2;
        this.MAX_TIME_THRESHOLD = 120;
        this.MIN_TIME_THRESHOLD = 10;
        
        this.initControls();
        this.draw();
    }

    initControls() {
        const waterFlowSlider = document.getElementById('waterFlow');
        const rockHardnessSlider = document.getElementById('rockHardness');
        
        waterFlowSlider.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            document.getElementById('waterFlowValue').textContent = value + ' m³/s';
            this.model.setWaterFlow(value);
        });

        rockHardnessSlider.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            document.getElementById('rockHardnessValue').textContent = value;
            this.model.setRockHardness(value);
        });

        document.getElementById('startBtn').addEventListener('click', () => this.start());
        document.getElementById('pauseBtn').addEventListener('click', () => this.pause());
        document.getElementById('resetBtn').addEventListener('click', () => this.reset());
        document.getElementById('saveBtn').addEventListener('click', () => this.saveData());
    }

    draw() {
        const ctx = this.ctx;
        const terrain = this.model.terrain.points;
        
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        const skyGradient = ctx.createLinearGradient(0, 0, 0, this.canvas.height * 0.3);
        skyGradient.addColorStop(0, '#87CEEB');
        skyGradient.addColorStop(1, '#E0F7FA');
        ctx.fillStyle = skyGradient;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height * 0.3);
        
        ctx.beginPath();
        ctx.moveTo(0, terrain[0].elevation);
        
        for (let i = 1; i < terrain.length; i++) {
            ctx.lineTo(terrain[i].x, terrain[i].elevation);
        }
        
        ctx.lineTo(this.canvas.width, this.canvas.height);
        ctx.lineTo(0, this.canvas.height);
        ctx.closePath();
        
        const rockGradient = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
        rockGradient.addColorStop(0, '#8D6E63');
        rockGradient.addColorStop(0.5, '#6D4C41');
        rockGradient.addColorStop(1, '#4E342E');
        ctx.fillStyle = rockGradient;
        ctx.fill();
        
        ctx.beginPath();
        ctx.moveTo(0, terrain[0].elevation);
        for (let i = 1; i < terrain.length; i++) {
            ctx.lineTo(terrain[i].x, terrain[i].elevation);
        }
        ctx.strokeStyle = '#5D4037';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        this.drawWater();
        this.drawWaterfall();
        this.drawWaterfallMarker();
        this.updateStats();
    }

    drawWater() {
        const ctx = this.ctx;
        const terrain = this.model.terrain.points;
        const waterfallPos = this.model.waterfallPosition;
        
        ctx.beginPath();
        ctx.moveTo(0, terrain[0].elevation - 5);
        
        for (let i = 1; i < terrain.length; i++) {
            if (terrain[i].x <= waterfallPos) {
                ctx.lineTo(terrain[i].x, terrain[i].elevation - 5);
            }
        }
        
        ctx.lineTo(waterfallPos, terrain[0].elevation - 5);
        ctx.lineTo(0, terrain[0].elevation - 5);
        ctx.closePath();
        
        const waterGradient = ctx.createLinearGradient(0, terrain[0].elevation - 20, 0, terrain[0].elevation);
        waterGradient.addColorStop(0, 'rgba(79, 195, 247, 0.9)');
        waterGradient.addColorStop(1, 'rgba(41, 182, 246, 0.7)');
        ctx.fillStyle = waterGradient;
        ctx.fill();
        
        ctx.beginPath();
        for (let i = 0; i < terrain.length; i++) {
            if (terrain[i].x <= waterfallPos) {
                ctx.lineTo(terrain[i].x, terrain[i].elevation - 5);
            }
        }
        ctx.strokeStyle = '#4FC3F7';
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    drawWaterfall() {
        const ctx = this.ctx;
        const waterfallPos = this.model.waterfallPosition;
        const terrain = this.model.terrain.points;
        
        const fallStart = terrain.find(p => p.x >= waterfallPos);
        if (!fallStart) return;
        
        const fallEndY = this.canvas.height * 0.7;
        
        ctx.beginPath();
        const time = Date.now() / 100;
        for (let y = fallStart.elevation; y < fallEndY; y += 3) {
            const wave = Math.sin(y * 0.1 + time) * 3;
            ctx.lineTo(waterfallPos + wave, y);
        }
        ctx.strokeStyle = 'rgba(79, 195, 247, 0.8)';
        ctx.lineWidth = 8;
        ctx.stroke();
        
        ctx.beginPath();
        for (let y = fallStart.elevation; y < fallEndY; y += 5) {
            const wave = Math.sin(y * 0.15 + time + 1) * 5;
            ctx.lineTo(waterfallPos + wave - 5, y);
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        this.drawSplash(waterfallPos, fallEndY);
    }

    drawSplash(x, y) {
        const ctx = this.ctx;
        const time = Date.now() / 50;
        
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI;
            const speed = 5 + Math.sin(time + i) * 3;
            const sx = x + Math.cos(angle) * speed * 5;
            const sy = y - Math.sin(angle) * speed * 3;
            const size = 2 + Math.sin(time + i) * 2;
            
            ctx.beginPath();
            ctx.arc(sx, sy, size, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.fill();
        }
    }

    drawWaterfallMarker() {
        const ctx = this.ctx;
        const waterfallPos = this.model.waterfallPosition;
        
        ctx.beginPath();
        ctx.moveTo(waterfallPos, 0);
        ctx.lineTo(waterfallPos, this.canvas.height);
        ctx.strokeStyle = 'rgba(255, 87, 34, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        
        ctx.fillStyle = '#FF5722';
        ctx.font = 'bold 14px Arial';
        ctx.fillText('瀑布', waterfallPos + 10, 30);
    }

    updateStats() {
        const stats = this.model.getStats();
        const scale = 0.5;
        
        document.getElementById('timeDisplay').textContent = Math.floor(stats.time) + ' 年';
        document.getElementById('retreatDisplay').textContent = (stats.retreatDistance * scale).toFixed(1) + ' m';
        document.getElementById('canyonDisplay').textContent = (stats.canyonDepth * scale).toFixed(1) + ' m';
        document.getElementById('erosionDisplay').textContent = (stats.erosionRate * scale).toFixed(2) + ' m/年';
    }

    start() {
        if (!this.isRunning) {
            this.isRunning = true;
            this.animate();
        }
    }

    pause() {
        this.isRunning = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }

    reset() {
        this.pause();
        this.model.reset();
        this.parameterId = null;
        this.saveCounter = 0;
        this.lastSnapshotPosition = null;
        this.lastSnapshotTime = 0;
        this.draw();
    }

    shouldSaveSnapshot() {
        if (!this.parameterId) return false;
        
        const currentPosition = this.model.waterfallPosition;
        const currentTime = this.model.getStats().time;
        
        if (this.lastSnapshotPosition === null) {
            this.lastSnapshotPosition = currentPosition;
            this.lastSnapshotTime = currentTime;
            return true;
        }
        
        const positionDelta = this.lastSnapshotPosition - currentPosition;
        const timeDelta = currentTime - this.lastSnapshotTime;
        
        if (positionDelta >= this.MIN_POSITION_THRESHOLD && timeDelta >= this.MIN_TIME_THRESHOLD) {
            this.lastSnapshotPosition = currentPosition;
            this.lastSnapshotTime = currentTime;
            return true;
        }
        
        if (timeDelta >= this.MAX_TIME_THRESHOLD) {
            this.lastSnapshotPosition = currentPosition;
            this.lastSnapshotTime = currentTime;
            return true;
        }
        
        return false;
    }

    animate() {
        if (!this.isRunning) return;
        
        this.model.step(0.5);
        this.draw();
        
        this.saveCounter++;
        if (this.shouldSaveSnapshot()) {
            this.saveSnapshot();
        }
        
        this.animationId = requestAnimationFrame(() => this.animate());
    }

    async saveData() {
        try {
            const waterFlow = parseFloat(document.getElementById('waterFlow').value);
            const rockHardness = parseFloat(document.getElementById('rockHardness').value);
            
            const response = await fetch('http://localhost:3000/api/parameters', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ waterFlow, rockHardness })
            });
            
            const result = await response.json();
            if (result.success) {
                this.parameterId = result.id;
                alert('参数已保存！快照将自动保存。');
            }
        } catch (error) {
            alert('保存失败，请确保后端服务已启动。');
        }
    }

    async saveSnapshot() {
        if (!this.parameterId) return;
        
        try {
            const terrainData = this.model.getTerrainData();
            const stats = this.model.getStats();
            
            await fetch('http://localhost:3000/api/snapshots', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    parameterId: this.parameterId,
                    timeStep: Math.floor(stats.time),
                    terrainData,
                    waterfallPosition: this.model.waterfallPosition
                })
            });
        } catch (error) {
            console.error('保存快照失败:', error);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new WaterfallVisualizer();
});
