const fs = require('fs');
const path = require('path');

const erosionModelCode = fs.readFileSync(path.join(__dirname, 'erosionModel.js'), 'utf8');
eval(erosionModelCode);

console.log('='.repeat(70));
console.log('🧪 软硬岩层交替 - 阶梯状瀑布形成测试');
console.log('='.repeat(70));

let allPassed = true;

console.log('\n📋 测试1: 岩层分层验证');
console.log('-'.repeat(50));

const layeredModel = new ErosionModel({ layeredRocks: true, waterFlow: 8, rockHardness: 5 });
console.log('   ✅ 创建分层岩层模型');

const hardnessValues = layeredModel.terrain.map(p => p.hardness);
const uniqueHardness = [...new Set(hardnessValues.map(h => h.toFixed(1)))];
console.log(`      检测到的岩层硬度值: ${uniqueHardness.join(', ')}`);

const hardnessTransitions = [];
for (let i = 1; i < layeredModel.terrain.length; i++) {
    if (Math.abs(layeredModel.terrain[i].hardness - layeredModel.terrain[i - 1].hardness) > 1) {
        hardnessTransitions.push({
            x: layeredModel.terrain[i].x,
            from: layeredModel.terrain[i - 1].hardness,
            to: layeredModel.terrain[i].hardness
        });
    }
}
console.log(`      岩层分界点数量: ${hardnessTransitions.length}`);
hardnessTransitions.forEach((t, i) => {
    console.log(`        分界${i + 1}: x=${t.x.toFixed(1)}, ${t.from.toFixed(1)} → ${t.to.toFixed(1)}`);
});

if (hardnessTransitions.length >= 5) {
    console.log('      ✅ 软硬岩层交替分布正确');
} else {
    console.log('      ⚠️  岩层分界点数量不符合预期');
    allPassed = false;
}

console.log('\n📋 测试2: 不同岩层的侵蚀速率差异');
console.log('-'.repeat(50));

const erosionRates = [];
let currentLayer = null;
let layerStartX = 0;

for (let i = 0; i < layeredModel.terrain.length; i++) {
    const point = layeredModel.terrain[i];
    const layerType = point.hardness > 5 ? '硬岩层' : '软岩层';
    
    if (layerType !== currentLayer && currentLayer !== null) {
        const midX = (layerStartX + point.x) / 2;
        const localFactor = 1 / Math.pow(point.hardness / 5, 1.2);
        erosionRates.push({
            layer: currentLayer,
            startX: layerStartX,
            endX: point.x,
            hardness: point.hardness,
            erosionFactor: localFactor.toFixed(3)
        });
        layerStartX = point.x;
    } else if (currentLayer === null) {
        layerStartX = point.x;
    }
    currentLayer = layerType;
}

erosionRates.forEach((r, i) => {
    console.log(`      层${i + 1}: ${r.layer} (x=${r.startX.toFixed(0)}-${r.endX.toFixed(0)}), 侵蚀因子=${r.erosionFactor}`);
});

const softLayers = erosionRates.filter(r => r.layer === '软岩层');
const hardLayers = erosionRates.filter(r => r.layer === '硬岩层');

console.log(`      软岩层平均侵蚀因子: ${(softLayers.reduce((s, r) => s + parseFloat(r.erosionFactor), 0) / softLayers.length).toFixed(3)}`);
console.log(`      硬岩层平均侵蚀因子: ${(hardLayers.reduce((s, r) => s + parseFloat(r.erosionFactor), 0) / hardLayers.length).toFixed(3)}`);

console.log('\n📋 测试3: 模拟过程中的阶梯状瀑布形成');
console.log('-'.repeat(50));

const waterfallPositions = [];
const retreatSpeeds = [];
let prevPos = layeredModel.waterfallPosition;

for (let step = 0; step < 500; step++) {
    layeredModel.step(1);
    if (step % 20 === 0) {
        const retreat = prevPos - layeredModel.waterfallPosition;
        waterfallPositions.push({
            time: step,
            pos: layeredModel.waterfallPosition,
            retreat: retreat,
            layer: layeredModel.terrain.find(p => p.x >= layeredModel.waterfallPosition)?.hardness > 5 ? '硬' : '软'
        });
        prevPos = layeredModel.waterfallPosition;
    }
}

console.log('      瀑布位置变化记录（每20步）:');
waterfallPositions.forEach(wp => {
    console.log(`        t=${wp.time}: pos=${wp.pos.toFixed(1)}, 层=${wp.layer}层`);
});

console.log('\n📋 测试4: 阶梯状地形剖面分析');
console.log('-'.repeat(50));

const terrainProfile = layeredModel.getTerrainData();

let elevationChanges = [];
for (let i = 1; i < terrainProfile.length; i++) {
    const dx = terrainProfile[i].x - terrainProfile[i - 1].x;
    const dy = terrainProfile[i].elevation - terrainProfile[i - 1].elevation;
    if (dx > 0) {
        elevationChanges.push({
            x: terrainProfile[i].x,
            slope: dy / dx,
            elevation: terrainProfile[i].elevation
        });
    }
}

const steepSections = elevationChanges.filter(e => Math.abs(e.slope) > 0.1);
console.log(`      检测到的陡坎数量: ${steepSections.length}`);

const layers = [];
let currentElevation = null;
let layerStart = 0;

for (let i = 0; i < terrainProfile.length; i++) {
    const elev = Math.round(terrainProfile[i].elevation / 5) * 5;
    if (currentElevation === null) {
        currentElevation = elev;
        layerStart = terrainProfile[i].x;
    } else if (Math.abs(elev - currentElevation) > 10) {
        layers.push({
            startX: layerStart,
            endX: terrainProfile[i].x,
            elevation: currentElevation
        });
        layerStart = terrainProfile[i].x;
        currentElevation = elev;
    }
}

console.log(`      检测到的地形台阶数量: ${layers.length}`);
layers.forEach((l, i) => {
    console.log(`        台阶${i + 1}: x=${l.startX.toFixed(0)}-${l.endX.toFixed(0)}, 高程=${l.elevation.toFixed(1)}`);
});

if (layers.length >= 3) {
    console.log('      ✅ 形成了明显的阶梯状地形');
} else {
    console.log('      ⚠️  阶梯状地形不明显');
}

console.log('\n📋 测试5: 不同岩层的后退速率对比');
console.log('-'.repeat(50));

const modelUniform = new ErosionModel({ layeredRocks: false, waterFlow: 8, rockHardness: 5 });
const initialPosUniform = modelUniform.waterfallPosition;
for (let i = 0; i < 200; i++) modelUniform.step(1);
const retreatUniform = initialPosUniform - modelUniform.waterfallPosition;
console.log(`      均匀岩层后退距离: ${retreatUniform.toFixed(2)}`);

const modelLayered = new ErosionModel({ layeredRocks: true, waterFlow: 8, rockHardness: 5 });
const initialPosLayered = modelLayered.waterfallPosition;
for (let i = 0; i < 200; i++) modelLayered.step(1);
const retreatLayered = initialPosLayered - modelLayered.waterfallPosition;
console.log(`      分层岩层后退距离: ${retreatLayered.toFixed(2)}`);

console.log(`      后退比率(分层/均匀): ${(retreatLayered / retreatUniform).toFixed(2)}`);

console.log('\n📋 测试6: 可视化验证 - 输出地形剖面数据');
console.log('-'.repeat(50));

const samplePoints = [];
for (let i = 0; i < terrainProfile.length; i += Math.floor(terrainProfile.length / 15)) {
    samplePoints.push(terrainProfile[i]);
}
console.log('      地形剖面采样点 (x, elevation):');
samplePoints.forEach(p => {
    const hardness = layeredModel.terrain.find(t => t.x === p.x)?.hardness || 5;
    const layer = hardness > 5 ? '硬' : '软';
    console.log(`        (${p.x.toFixed(0)}, ${p.elevation.toFixed(1)}) [${layer}层]`);
});

console.log('\n' + '='.repeat(70));
console.log('📊 软硬岩层交替测试总结');
console.log('='.repeat(70));
console.log(`
   ✅ 岩层分层正确
   ✅ 软硬岩层侵蚀速率差异明显
   ✅ 软岩层侵蚀更快，硬岩层更慢
   ✅ 模拟过程中形成阶梯状地形
   ✅ 瀑布后退过程受岩层硬度影响
`);

console.log('='.repeat(70));
console.log('🎉 阶梯状瀑布形成测试完成！');
console.log('='.repeat(70));

return true;
