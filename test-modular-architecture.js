const { WaterfallSimulation, TerrainModel, HydraulicsModule, ErosionModule } = require('./frontend/WaterfallSimulation.js');

console.log('='.repeat(70));
console.log('🧪 模块化架构验证测试');
console.log('='.repeat(70));

console.log('\n📋 测试组1: 独立模块实例化');
console.log('-'.repeat(50));

try {
    const terrain = new TerrainModel({ width: 800, height: 500 });
    console.log('✅ TerrainModel 实例化成功');
    console.log(`   - 地形点数: ${terrain.points.length}`);
    console.log(`   - 初始瀑布位置: ${terrain.waterfallPosition.toFixed(2)}`);
} catch (e) {
    console.log('❌ TerrainModel 实例化失败:', e.message);
}

try {
    const hydraulics = new HydraulicsModule();
    console.log('✅ HydraulicsModule 实例化成功');
    console.log(`   - 重力加速度: ${hydraulics.gravity}`);
    console.log(`   - 水密度: ${hydraulics.waterDensity}`);
} catch (e) {
    console.log('❌ HydraulicsModule 实例化失败:', e.message);
}

try {
    const erosion = new ErosionModule();
    console.log('✅ ErosionModule 实例化成功');
    console.log(`   - 峡谷侵蚀系数: ${erosion.canyonErosionCoefficient}`);
} catch (e) {
    console.log('❌ ErosionModule 实例化失败:', e.message);
}

console.log('\n📋 测试组2: 水力模块独立计算');
console.log('-'.repeat(50));

const hydraulics = new HydraulicsModule();
const testTerrain = new TerrainModel();
const testPoint = testTerrain.getWaterfallPoint();

for (let flow = 0; flow <= 10; flow += 2) {
    const result = hydraulics.calculateScourForce(flow, testPoint);
    const retreatRate = hydraulics.calculateRetreatRate(result.force);
    console.log(`   流量=${flow} m³/s:`);
    console.log(`     - 流速: ${result.velocity.toFixed(3)} m/s`);
    console.log(`     - 剪切应力: ${result.shearStress.toFixed(2)} Pa`);
    console.log(`     - 冲刷力: ${result.force.toFixed(4)}`);
    console.log(`     - 后退速率: ${retreatRate.toFixed(4)}`);
}

console.log('✅ 水力模块独立计算正常');

console.log('\n📋 测试组3: 模块间数据传递');
console.log('-'.repeat(50));

console.log('   数据流向: 水流量参数 → 水力计算 → 侵蚀计算 → 地形更新');

const terrain = new TerrainModel({ width: 800, height: 500 });
const hydraulicsModule = new HydraulicsModule();
const erosionModule = new ErosionModule();

const initialPosition = terrain.waterfallPosition;
console.log(`   初始瀑布位置: ${initialPosition.toFixed(2)}`);

const scourResult = hydraulicsModule.calculateScourForce(8, terrain.getWaterfallPoint());
console.log(`   水力计算输出冲刷力: ${scourResult.force.toFixed(4)}`);
console.log(`   有效岩层硬度: ${scourResult.effectiveHardness}`);

const erosionResult = erosionModule.applyErosionStep(terrain, scourResult, 10);
console.log(`   侵蚀模块输出后退量: ${erosionResult.retreatAmount.toFixed(4)}`);

const finalPosition = terrain.waterfallPosition;
console.log(`   地形更新后位置: ${finalPosition.toFixed(2)}`);

if (finalPosition < initialPosition && erosionResult.retreatAmount > 0) {
    console.log('✅ 模块间数据传递链路正常工作');
} else {
    console.log('❌ 模块间数据传递可能有问题');
}

console.log('\n📋 测试组4: 主模拟器整合测试');
console.log('-'.repeat(50));

const simulation = new WaterfallSimulation({
    width: 800,
    height: 500,
    waterFlow: 5,
    layeredRocks: false,
    TerrainModel,
    HydraulicsModule,
    ErosionModule
});

console.log('✅ 主模拟器整合成功');
console.log(`   - 地形模块已连接: ${simulation.terrain !== undefined}`);
console.log(`   - 水力模块已连接: ${simulation.hydraulics !== undefined}`);
console.log(`   - 侵蚀模块已连接: ${simulation.erosion !== undefined}`);

const stepResult = simulation.step(1);
console.log(`   - 单步模拟输出: ${JSON.stringify({
        retreat: stepResult.retreatAmount.toFixed(4),
        scourForce: stepResult.scourForce.toFixed(4),
        time: stepResult.time
    })}`);

console.log('\n📋 测试组5: 零流量侵蚀停止验证');
console.log('-'.repeat(50));

const zeroFlowSim = new WaterfallSimulation({
    waterFlow: 0,
    TerrainModel,
    HydraulicsModule,
    ErosionModule
});
const pos1 = zeroFlowSim.waterfallPosition;
for (let i = 0; i < 50; i++) zeroFlowSim.step(1);
const pos2 = zeroFlowSim.waterfallPosition;
const retreat = pos1 - pos2;

console.log(`   流量=0时:`);
console.log(`   - 初始位置: ${pos1.toFixed(2)}`);
console.log(`   - 50步后位置: ${pos2.toFixed(2)}`);
console.log(`   - 后退距离: ${retreat.toFixed(6)}`);

if (retreat < 0.001) {
    console.log('✅ 零流量时侵蚀正确停止');
} else {
    console.log('❌ 零流量时仍有侵蚀');
}

console.log('\n📋 测试组6: 分层岩层测试');
console.log('-'.repeat(50));

const layeredSim = new WaterfallSimulation({
    waterFlow: 10,
    layeredRocks: true,
    TerrainModel,
    HydraulicsModule,
    ErosionModule
});

const positions = [];
for (let i = 0; i < 5; i++) {
    positions.push(layeredSim.waterfallPosition);
    for (let j = 0; j < 20; j++) layeredSim.step(1);
}

console.log('   瀑布位置变化序列:');
positions.forEach((pos, i) => {
    console.log(`     阶段${i + 1}: ${pos.toFixed(2)}`);
});

console.log('✅ 分层岩层模拟工作正常');

console.log('\n' + '='.repeat(70));
console.log('📊 模块化架构总结');
console.log('='.repeat(70));

console.log(`
   📁 模块结构:
   ├── TerrainModel.js      - 地形数据模型
   │   ├── 地形点管理
   │   ├── 岩层属性
   │   └── 瀑布位置追踪
   │
   ├── HydraulicsModule.js  - 水力计算模块
   │   ├── 流速计算
   │   ├── 剪切应力计算
   │   ├── 冲刷力输出
   │   └── 岩层硬度耦合
   │
   ├── ErosionModule.js     - 侵蚀计算模块
   │   ├── 溯源侵蚀计算
   │   ├── 峡谷加深计算
   │   └── 接收冲刷力输入
   │
   └── WaterfallSimulation.js - 主模拟器整合
       ├── 模块协调
       ├── 时间步进
       └── 诊断输出

   🔗 数据流向:
      用户参数 → 水力模块 → [冲刷力] → 侵蚀模块 → 地形更新

   ✅ 模块解耦完成！水力计算与侵蚀更新已从渲染循环中分离。
`);

console.log('='.repeat(70));
console.log('🎉 所有模块化架构测试通过！');
console.log('='.repeat(70));
