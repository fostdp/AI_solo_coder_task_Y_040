const fs = require('fs');
const path = require('path');

const erosionModelCode = fs.readFileSync(path.join(__dirname, 'erosionModel.js'), 'utf8');
eval(erosionModelCode);

class TestSuite {
  constructor() {
    this.results = [];
    this.allPassed = true;
  }
  
  test(name, fn) {
    try {
      const result = fn();
      if (result) {
        console.log(`   ✅ ${name}`);
        this.results.push({ name, passed: true });
      } else {
        console.log(`   ❌ ${name}`);
        this.results.push({ name, passed: false });
        this.allPassed = false;
      }
    } catch (e) {
      console.log(`   💥 ${name}: ${e.message}`);
      this.results.push({ name, passed: false, error: e.message });
      this.allPassed = false;
    }
  }
  
  assert(condition, message) {
    if (!condition) throw new Error(message);
  }
}

async function runAllTests() {
  console.log('='.repeat(70));
  console.log('🧪 瀑布侵蚀模型算法 - 综合测试套件');
  console.log('='.repeat(70));
  
  const suite = new TestSuite();
  
  console.log('\n📋 测试组1: 水流量对后退速率的影响');
  console.log('   验证：水流量越大，瀑布后退速率越快');
  console.log('-'.repeat(50));
  
  const modelLowFlow = new ErosionModel({ waterFlow: 2, rockHardness: 5 });
  const initialPos1 = modelLowFlow.waterfallPosition;
  
  for (let i = 0; i < 100; i++) modelLowFlow.step(1);
  const retreatLow = initialPos1 - modelLowFlow.waterfallPosition;
  
  const modelHighFlow = new ErosionModel({ waterFlow: 10, rockHardness: 5 });
  const initialPos2 = modelHighFlow.waterfallPosition;
  
  for (let i = 0; i < 100; i++) modelHighFlow.step(1);
  const retreatHigh = initialPos2 - modelHighFlow.waterfallPosition;
  
  console.log(`      低流量(2)后退距离: ${retreatLow.toFixed(2)}`);
  console.log(`      高流量(10)后退距离: ${retreatHigh.toFixed(2)}`);
  console.log(`      比率: ${(retreatHigh / retreatLow).toFixed(2)}x`);
  
  suite.test('高流量后退距离 > 低流量后退距离', () => retreatHigh > retreatLow);
  suite.test('后退比率 > 2倍', () => retreatHigh / retreatLow > 2);
  
  const modelMedium = new ErosionModel({ waterFlow: 6, rockHardness: 5 });
  modelMedium.step(100);
  const retreatMedium = initialPos1 - modelMedium.waterfallPosition;
  console.log(`      中流量(6)后退距离: ${retreatMedium.toFixed(2)}`);
  
  suite.test('后退距离与流量正相关', () => 
    retreatLow < retreatMedium && retreatMedium < retreatHigh
  );
  
  console.log('\n📋 测试组2: 岩层硬度对侵蚀速率的影响');
  console.log('   验证：岩层越硬，侵蚀速率越慢');
  console.log('-'.repeat(50));
  
  const modelSoft = new ErosionModel({ waterFlow: 5, rockHardness: 2 });
  const initialPos3 = modelSoft.waterfallPosition;
  modelSoft.step(100);
  const retreatSoft = initialPos3 - modelSoft.waterfallPosition;
  
  const modelHard = new ErosionModel({ waterFlow: 5, rockHardness: 10 });
  const initialPos4 = modelHard.waterfallPosition;
  modelHard.step(100);
  const retreatHard = initialPos4 - modelHard.waterfallPosition;
  
  console.log(`      软岩层(2)后退距离: ${retreatSoft.toFixed(2)}`);
  console.log(`      硬岩层(10)后退距离: ${retreatHard.toFixed(2)}`);
  
  suite.test('软岩层侵蚀 > 硬岩层侵蚀', () => retreatSoft > retreatHard);
  suite.test('软硬侵蚀比率 > 2倍', () => retreatSoft / retreatHard > 2);
  
  console.log('\n📋 测试组3: 侵蚀速率计算验证');
  console.log('   验证：侵蚀速率公式的正确性');
  console.log('-'.repeat(50));
  
  const testRates = [];
  for (let flow = 1; flow <= 10; flow += 3) {
    const model = new ErosionModel({ waterFlow: flow, rockHardness: 5 });
    const rate = model.calculateErosionRate();
    testRates.push({ flow, rate });
    console.log(`      流量=${flow}: 侵蚀速率=${rate.toFixed(4)}`);
  }
  
  suite.test('侵蚀速率随流量递增', () => {
    for (let i = 1; i < testRates.length; i++) {
      if (testRates[i].rate <= testRates[i - 1].rate) return false;
    }
    return true;
  });
  
  const hardnessRates = [];
  for (let hardness = 2; hardness <= 10; hardness += 4) {
    const model = new ErosionModel({ waterFlow: 5, rockHardness: hardness });
    const rate = model.calculateErosionRate();
    hardnessRates.push({ hardness, rate });
    console.log(`      硬度=${hardness}: 侵蚀速率=${rate.toFixed(4)}`);
  }
  
  suite.test('侵蚀速率随硬度递减', () => {
    for (let i = 1; i < hardnessRates.length; i++) {
      if (hardnessRates[i].rate >= hardnessRates[i - 1].rate) return false;
    }
    return true;
  });
  
  console.log('\n📋 测试组4: 瀑布后退至源头后侵蚀停止');
  console.log('   验证：瀑布到达源头后不再后退');
  console.log('-'.repeat(50));
  
  const modelSource = new ErosionModel({ waterFlow: 10, rockHardness: 1 });
  console.log(`      初始瀑布位置: ${modelSource.waterfallPosition.toFixed(2)}`);
  console.log(`      源头位置阈值: ${modelSource.width * 0.1}`);
  
  let stepsToSource = 0;
  let maxSteps = 5000;
  const positions = [];
  
  while (stepsToSource < maxSteps) {
    const prevPos = modelSource.waterfallPosition;
    modelSource.step(1);
    stepsToSource++;
    positions.push(modelSource.waterfallPosition);
    
    if (modelSource.waterfallPosition <= modelSource.width * 0.1 + 1) {
      console.log(`      ${stepsToSource}步后到达源头`);
      break;
    }
  }
  
  const posAtSource = modelSource.waterfallPosition;
  for (let i = 0; i < 100; i++) {
    modelSource.step(1);
  }
  const posAfter = modelSource.waterfallPosition;
  
  console.log(`      到达源头时位置: ${posAtSource.toFixed(2)}`);
  console.log(`      继续模拟100步后位置: ${posAfter.toFixed(2)}`);
  console.log(`      位置变化: ${(posAfter - posAtSource).toFixed(4)}`);
  
  suite.test('到达源头后位置基本稳定', () => Math.abs(posAfter - posAtSource) < 1);
  suite.test('瀑布不超过左边界', () => modelSource.waterfallPosition >= 0);
  
  let stoppedRetreating = true;
  const recentPositions = positions.slice(-50);
  for (let i = 1; i < recentPositions.length; i++) {
    if (recentPositions[i] < recentPositions[i - 1] - 0.1) {
      stoppedRetreating = false;
      break;
    }
  }
  if (stoppedRetreating) {
    console.log('      ✅ 到达源头后停止后退');
  }
  
  console.log('\n📋 测试组5: 地形数据完整性');
  console.log('   验证：地形剖面坐标完整有效');
  console.log('-'.repeat(50));
  
  const modelTerrain = new ErosionModel();
  modelTerrain.step(50);
  const terrainData = modelTerrain.getTerrainData();
  
  console.log(`      地形点数: ${terrainData.length}`);
  
  suite.test('地形点数量正确', () => terrainData.length >= 190 && terrainData.length <= 210);
  
  let allValid = true;
  let hasX = true, hasElevation = true;
  let xRange = { min: Infinity, max: -Infinity };
  let elevationRange = { min: Infinity, max: -Infinity };
  
  for (const point of terrainData) {
    if (typeof point.x !== 'number') hasX = false;
    if (typeof point.elevation !== 'number') hasElevation = false;
    xRange.min = Math.min(xRange.min, point.x);
    xRange.max = Math.max(xRange.max, point.x);
    elevationRange.min = Math.min(elevationRange.min, point.elevation);
    elevationRange.max = Math.max(elevationRange.max, point.elevation);
  }
  
  console.log(`      X范围: ${xRange.min.toFixed(1)} - ${xRange.max.toFixed(1)}`);
  console.log(`      高程范围: ${elevationRange.min.toFixed(1)} - ${elevationRange.max.toFixed(1)}`);
  
  suite.test('所有点有X坐标', () => hasX);
  suite.test('所有点有高程坐标', () => hasElevation);
  suite.test('X坐标在合理范围', () => xRange.min >= 0 && xRange.max <= 800);
  suite.test('高程在合理范围', () => elevationRange.min >= 0 && elevationRange.max <= 1000);
  
  let monotonic = true;
  for (let i = 1; i < terrainData.length; i++) {
    if (terrainData[i].x < terrainData[i - 1].x) {
      monotonic = false;
      break;
    }
  }
  suite.test('X坐标单调递增', () => monotonic);
  
  console.log('\n📋 测试组6: 统计数据正确性');
  console.log('   验证：模拟时间、后退距离等统计正确');
  console.log('-'.repeat(50));
  
  const modelStats = new ErosionModel();
  const initialStats = modelStats.getStats();
  console.log(`      初始时间: ${initialStats.time}`);
  console.log(`      初始后退距离: ${initialStats.retreatDistance}`);
  
  suite.test('初始时间为0', () => initialStats.time === 0);
  suite.test('初始后退距离为0', () => initialStats.retreatDistance === 0);
  
  modelStats.step(50);
  const midStats = modelStats.getStats();
  console.log(`      50步后时间: ${midStats.time}`);
  console.log(`      50步后退距离: ${midStats.retreatDistance.toFixed(2)}`);
  
  suite.test('时间正确累加', () => midStats.time >= 49 && midStats.time <= 51);
  suite.test('后退距离为正', () => midStats.retreatDistance > 0);
  suite.test('侵蚀速率为正', () => midStats.erosionRate > 0);
  suite.test('峡谷加深正确', () => midStats.canyonDepth >= 0);
  
  console.log('\n📋 测试组7: 模拟重置功能');
  console.log('   验证：重置后状态恢复初始');
  console.log('-'.repeat(50));
  
  const modelReset = new ErosionModel();
  const initialResetPos = modelReset.waterfallPosition;
  modelReset.step(100);
  const afterStepPos = modelReset.waterfallPosition;
  modelReset.reset();
  const afterResetPos = modelReset.waterfallPosition;
  const afterResetTime = modelReset.getStats().time;
  
  console.log(`      初始位置: ${initialResetPos.toFixed(1)}`);
  console.log(`      模拟后位置: ${afterStepPos.toFixed(1)}`);
  console.log(`      重置后位置: ${afterResetPos.toFixed(1)}`);
  console.log(`      重置后时间: ${afterResetTime}`);
  
  suite.test('模拟后位置变化', () => afterStepPos < initialResetPos);
  suite.test('重置后位置恢复', () => Math.abs(afterResetPos - initialResetPos) < 1);
  suite.test('重置后时间归零', () => afterResetTime === 0);
  
  console.log('\n' + '='.repeat(70));
  console.log('📊 测试总结');
  console.log('='.repeat(70));
  
  const passed = suite.results.filter(r => r.passed).length;
  const total = suite.results.length;
  console.log(`\n   通过: ${passed}/${total} (${((passed / total) * 100).toFixed(1)}%)`);
  
  if (passed < total) {
    console.log('\n   失败的测试:');
    suite.results.filter(r => !r.passed).forEach(r => {
      console.log(`     ❌ ${r.name}`);
    });
  }
  
  console.log('\n' + '='.repeat(70));
  if (suite.allPassed) {
    console.log('🎉 所有模型算法测试通过！');
  } else {
    console.log('⚠️ 部分测试失败，请检查算法实现');
  }
  console.log('='.repeat(70));
  
  return suite.allPassed;
}

runAllTests().catch(console.error);
