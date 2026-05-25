const AdaptiveSampling = require('./backend/adaptiveSampling');
const { WaterfallSimulation, TerrainModel, HydraulicsModule, ErosionModule } = require('./frontend/WaterfallSimulation.js');

console.log('='.repeat(70));
console.log('🧪 瀑布侵蚀模拟工程化测试');
console.log('='.repeat(70));

let allTestsPassed = true;

console.log('\n📋 测试组1: 后端速率自适应采样算法');
console.log('-'.repeat(50));

try {
  const sampler = new AdaptiveSampling({
    minPositionThreshold: 0.5,
    maxPositionThreshold: 5,
    minTimeInterval: 1,
    maxTimeInterval: 120
  });

  console.log('  1.1 初始状态测试');
  const firstResult = sampler.shouldSample(280, 0);
  console.log(`     首次采样: ${firstResult.shouldSample ? '✅ 通过' : '❌ 失败'}`);
  console.log(`     原因: ${firstResult.reason}`);

  console.log('\n  1.2 慢速侵蚀场景（低采样率）');
  const slowResults = [];
  for (let i = 1; i <= 50; i++) {
    const result = sampler.shouldSample(280 - i * 0.05, i);
    if (result.shouldSample) {
      slowResults.push(result);
    }
  }
  console.log(`     50步内采样次数: ${slowResults.length} (预期: 2-5次)`);
  if (slowResults.length >= 2 && slowResults.length <= 5) {
    console.log('     ✅ 慢速侵蚀场景采样率合理');
  } else {
    console.log('     ⚠️  慢速侵蚀场景采样率可能需要调整');
    allTestsPassed = false;
  }

  sampler.reset();
  console.log('\n  1.3 快速侵蚀场景（高采样率）');
  const fastResults = [];
  for (let i = 1; i <= 50; i++) {
    const result = sampler.shouldSample(280 - i * 0.5, i);
    if (result.shouldSample) {
      fastResults.push(result);
    }
  }
  console.log(`     50步内采样次数: ${fastResults.length} (预期: >15次)`);
  if (fastResults.length > 15) {
    console.log('     ✅ 快速侵蚀场景自动加密采样');
  } else {
    console.log('     ❌ 快速侵蚀场景采样率不足');
    allTestsPassed = false;
  }

  sampler.reset();
  console.log('\n  1.4 速度自适应计算测试');
  for (let i = 1; i <= 10; i++) {
    sampler.shouldSample(280 - i * 0.8, i);
  }
  const velocity = sampler.calculateInstantaneousVelocity(280 - 10 * 0.8, 10);
  console.log(`     计算侵蚀速度: ${velocity.toFixed(4)} 单位/步`);
  const interval = sampler.calculateAdaptiveInterval(velocity);
  console.log(`     自适应采样间隔: ${interval.toFixed(1)} 步`);
  if (velocity > 0 && interval > 0) {
    console.log('     ✅ 速度自适应计算正常');
  } else {
    console.log('     ❌ 速度自适应计算异常');
    allTestsPassed = false;
  }

  sampler.reset();
  console.log('\n  1.5 地形点压缩优化测试');
  const testTerrain = Array.from({ length: 200 }, (_, i) => ({
    x: i * 4,
    elevation: 100 + Math.sin(i * 0.1) * 50
  }));
  const optimized = sampler.optimizeTerrainPoints(testTerrain, 100);
  console.log(`     原始点数: ${testTerrain.length}`);
  console.log(`     优化后点数: ${optimized.length}`);
  console.log(`     压缩比: ${(optimized.length / testTerrain.length * 100).toFixed(1)}%`);
  if (optimized.length <= 120 && optimized.length >= 80) {
    console.log('     ✅ 地形点压缩优化正常');
  } else {
    console.log('     ❌ 地形点压缩优化异常');
    allTestsPassed = false;
  }

  console.log('\n  1.6 采样质量指标');
  const quality = sampler.getCompressionQuality();
  if (quality) {
    console.log(`     总采样数: ${quality.sampleCount}`);
    console.log(`     压缩比: ${quality.compressionRatio.toFixed(2)}x`);
  }

} catch (e) {
  console.log('  ❌ 自适应采样测试失败:', e.message);
  allTestsPassed = false;
}

console.log('\n📋 测试组2: 前端水流存在状态校验');
console.log('-'.repeat(50));

try {
  const erosion = new ErosionModule();

  console.log('  2.1 水流量边界值测试');
  
  const testCases = [
    { flow: 0, expectValid: false, desc: '流量=0' },
    { flow: 0.005, expectValid: false, desc: '流量=0.005 (低于阈值)' },
    { flow: 0.01, expectValid: true, desc: '流量=0.01 (等于阈值)' },
    { flow: 0.5, expectValid: true, desc: '流量=0.5 (正常流量)' },
    { flow: 10, expectValid: true, desc: '流量=10 (大流量)' },
    { flow: -1, expectValid: false, desc: '流量=-1 (负值)' },
    { flow: undefined, expectValid: false, desc: '流量=undefined' },
    { flow: null, expectValid: false, desc: '流量=null' },
    { flow: '5', expectValid: false, desc: '流量="5" (字符串)' }
  ];

  let passedCases = 0;
  testCases.forEach(test => {
    const result = erosion.validateWaterFlow(test.flow);
    const passed = result.valid === test.expectValid;
    if (passed) passedCases++;
    console.log(`     ${test.desc}: ${passed ? '✅' : '❌'} [${result.message}]`);
  });

  if (passedCases === testCases.length) {
    console.log('     ✅ 所有水流量边界值测试通过');
  } else {
    console.log(`     ❌ ${testCases.length - passedCases} 个测试用例失败`);
    allTestsPassed = false;
  }

  console.log('\n  2.2 canErode 辅助方法测试');
  const canErode1 = erosion.canErode(0);
  const canErode2 = erosion.canErode(5);
  console.log(`     canErode(0) = ${canErode1} (预期: false)`);
  console.log(`     canErode(5) = ${canErode2} (预期: true)`);
  if (!canErode1 && canErode2) {
    console.log('     ✅ canErode 方法工作正常');
  } else {
    console.log('     ❌ canErode 方法异常');
    allTestsPassed = false;
  }

  console.log('\n  2.3 完整侵蚀输入验证');
  const terrain = new TerrainModel();
  const hydraulics = new HydraulicsModule();
  
  const hydraulicsResultZero = hydraulics.calculateScourForce(0, terrain.getWaterfallPoint());
  const validationZero = erosion.validateErosionInputs(terrain, hydraulicsResultZero, 1);
  console.log(`     零流量验证结果: ${validationZero.valid ? '无效 (正确)' : '有效 (预期)'}`);
  console.log(`     错误数量: ${validationZero.errors?.length || 0}`);
  
  const hydraulicsResultNormal = hydraulics.calculateScourForce(5, terrain.getWaterfallPoint());
  const validationNormal = erosion.validateErosionInputs(terrain, hydraulicsResultNormal, 1);
  console.log(`     正常流量验证结果: ${validationNormal.valid ? '有效 (正确)' : '无效'}`);

  if (!validationZero.valid && validationNormal.valid) {
    console.log('     ✅ 完整输入验证正常工作');
  } else {
    console.log('     ❌ 完整输入验证异常');
    allTestsPassed = false;
  }

  console.log('\n  2.4 零流量侵蚀实际效果测试');
  const terrain1 = new TerrainModel();
  const initialPos = terrain1.waterfallPosition;
  
  const zeroHydraulicsResult = hydraulics.calculateScourForce(0, terrain1.getWaterfallPoint());
  const zeroErosionResult = erosion.applyErosionStep(terrain1, zeroHydraulicsResult, 10, 0);
  
  console.log(`     初始位置: ${initialPos.toFixed(2)}`);
  console.log(`     侵蚀后退量: ${zeroErosionResult.retreatAmount.toFixed(6)} (预期: 0)`);
  console.log(`     侵蚀后位置: ${terrain1.waterfallPosition.toFixed(2)}`);
  console.log(`     eroded标志: ${zeroErosionResult.eroded}`);
  console.log(`     停止原因: ${zeroErosionResult.reason}`);
  
  if (zeroErosionResult.retreatAmount === 0 && !zeroErosionResult.eroded) {
    console.log('     ✅ 零流量时侵蚀正确停止');
  } else {
    console.log('     ❌ 零流量时仍发生侵蚀');
    allTestsPassed = false;
  }

  console.log('\n  2.5 正常流量对比测试');
  const terrain2 = new TerrainModel();
  const normalHydraulicsResult = hydraulics.calculateScourForce(5, terrain2.getWaterfallPoint());
  const normalErosionResult = erosion.applyErosionStep(terrain2, normalHydraulicsResult, 10, 5);
  
  console.log(`     流量=5时后退量: ${normalErosionResult.retreatAmount.toFixed(4)}`);
  console.log(`     eroded标志: ${normalErosionResult.eroded}`);
  
  if (normalErosionResult.retreatAmount > 0 && normalErosionResult.eroded) {
    console.log('     ✅ 正常流量时侵蚀正确执行');
  } else {
    console.log('     ❌ 正常流量时侵蚀未执行');
    allTestsPassed = false;
  }

  console.log('\n  2.6 获取验证错误历史');
  const errors = erosion.getLastValidationErrors();
  console.log(`     历史错误数量: ${errors.length}`);

} catch (e) {
  console.log('  ❌ 水流状态校验测试失败:', e.message);
  console.log(e.stack);
  allTestsPassed = false;
}

console.log('\n📋 测试组3: 主模拟器端到端集成');
console.log('-'.repeat(50));

try {
  console.log('  3.1 从零流量切换到正常流量');
  const sim = new WaterfallSimulation({
    TerrainModel,
    HydraulicsModule,
    ErosionModule
  });
  
  sim.setWaterFlow(0);
  let totalRetreat = 0;
  for (let i = 0; i < 50; i++) {
    const result = sim.step(1);
    totalRetreat += result.retreatAmount;
  }
  console.log(`     零流量50步后退量: ${totalRetreat.toFixed(6)}`);
  
  sim.setWaterFlow(8);
  totalRetreat = 0;
  for (let i = 0; i < 50; i++) {
    const result = sim.step(1);
    totalRetreat += result.retreatAmount;
  }
  console.log(`     大流量50步后退量: ${totalRetreat.toFixed(4)}`);
  
  if (totalRetreat > 0.1) {
    console.log('     ✅ 流量切换后侵蚀正确响应');
  } else {
    console.log('     ❌ 流量切换后侵蚀响应异常');
    allTestsPassed = false;
  }

  console.log('\n  3.2 侵蚀诊断信息');
  const stats = sim.getStats();
  console.log(`     模拟时间: ${stats.time}`);
  console.log(`     总后退距离: ${stats.retreatDistance.toFixed(4)}`);
  console.log(`     峡谷加深: ${stats.canyonDepth.toFixed(4)}`);
  console.log(`     当前侵蚀速率: ${stats.erosionRate.toFixed(6)}`);

} catch (e) {
  console.log('  ❌ 端到端集成测试失败:', e.message);
  console.log(e.stack);
  allTestsPassed = false;
}

console.log('\n' + '='.repeat(70));
console.log('📊 工程化改进总结');
console.log('='.repeat(70));

console.log(`
  ✅ 后端自适应采样:
     - 基于侵蚀速度动态调整采样间隔
     - 快速侵蚀时加密采样（数据保真）
     - 慢速侵蚀时降低采样（节省存储）
     - 基于曲率的地形点压缩算法

  ✅ 前端水流状态校验:
     - 完整的水流量边界值验证
     - 零流量时侵蚀停止
     - 输入参数完整性检查
     - 错误原因诊断输出
`);

console.log('='.repeat(70));
if (allTestsPassed) {
  console.log('🎉 所有工程化测试通过！系统具备生产级质量');
} else {
  console.log('⚠️  部分测试失败，请检查并修复');
}
console.log('='.repeat(70));
