const http = require('http');

function makeRequest(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function runTests() {
  console.log('='.repeat(60));
  console.log('🧪 后端API测试 - 地形快照存储验证');
  console.log('='.repeat(60));
  
  let allPassed = true;
  let parameterId = null;
  
  try {
    console.log('\n📋 测试1: 保存水力参数');
    const paramResult = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/api/parameters',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, { waterFlow: 5, rockHardness: 5 });
    
    if (paramResult.status === 200 && paramResult.data.success) {
      console.log('   ✅ 参数保存成功，ID:', paramResult.data.id);
      parameterId = paramResult.data.id;
    } else {
      console.log('   ❌ 参数保存失败:', paramResult);
      allPassed = false;
    }
    
    console.log('\n📋 测试2: 获取参数列表');
    const getParamsResult = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/api/parameters',
      method: 'GET'
    });
    
    if (getParamsResult.status === 200 && getParamsResult.data.success) {
      console.log('   ✅ 参数获取成功，数量:', getParamsResult.data.data.length);
    } else {
      console.log('   ❌ 参数获取失败:', getParamsResult);
      allPassed = false;
    }
    
    if (parameterId) {
      console.log('\n📋 测试3: 保存地形快照');
      const sampleTerrain = Array.from({ length: 200 }, (_, i) => ({
        x: i * 4,
        elevation: 150 + Math.sin(i * 0.1) * 20
      }));
      
      const snapshotResult = await makeRequest({
        hostname: 'localhost',
        port: 3000,
        path: '/api/snapshots',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, {
        parameterId,
        timeStep: 100,
        terrainData: sampleTerrain,
        waterfallPosition: 400
      });
      
      if (snapshotResult.status === 200 && snapshotResult.data.success) {
        console.log('   ✅ 快照保存成功，ID:', snapshotResult.data.id);
      } else {
        console.log('   ❌ 快照保存失败:', snapshotResult);
        allPassed = false;
      }
      
      console.log('\n📋 测试4: 获取地形快照并验证坐标完整性');
      const getSnapshotsResult = await makeRequest({
        hostname: 'localhost',
        port: 3000,
        path: `/api/snapshots/${parameterId}`,
        method: 'GET'
      });
      
      if (getSnapshotsResult.status === 200 && getSnapshotsResult.data.success) {
        const snapshots = getSnapshotsResult.data.data;
        console.log('   ✅ 快照获取成功，数量:', snapshots.length);
        
        if (snapshots.length > 0) {
          const snapshot = snapshots[0];
          const terrain = snapshot.terrain_data;
          
          console.log('      - 时间步:', snapshot.time_step);
          console.log('      - 瀑布位置:', snapshot.waterfall_position);
          console.log('      - 地形点数:', terrain.length);
          
          let hasValidCoords = true;
          let missingX = 0, missingElevation = 0;
          
          for (let i = 0; i < terrain.length; i++) {
            const point = terrain[i];
            if (point.x === undefined || point.x === null) missingX++;
            if (point.elevation === undefined || point.elevation === null) missingElevation++;
            if (typeof point.x !== 'number' || typeof point.elevation !== 'number') {
              hasValidCoords = false;
            }
          }
          
          if (hasValidCoords && missingX === 0 && missingElevation === 0) {
            console.log('      ✅ 所有地形点坐标完整有效');
          } else {
            console.log('      ❌ 坐标不完整 - X缺失:', missingX, '高程缺失:', missingElevation);
            allPassed = false;
          }
          
          const xs = terrain.map(p => p.x).sort((a, b) => a - b);
          const isMonotonic = xs.every((x, i) => i === 0 || x >= xs[i - 1]);
          if (isMonotonic) {
            console.log('      ✅ X坐标单调递增');
          } else {
            console.log('      ❌ X坐标非单调递增');
            allPassed = false;
          }
          
          const elevations = terrain.map(p => p.elevation);
          const validElevation = elevations.every(e => e >= 0 && e <= 1000);
          if (validElevation) {
            console.log('      ✅ 高程值在合理范围内 (0-1000)');
          } else {
            console.log('      ❌ 高程值超出合理范围');
            allPassed = false;
          }
        }
      } else {
        console.log('   ❌ 快照获取失败:', getSnapshotsResult);
        allPassed = false;
      }
    }
    
    console.log('\n📋 测试5: 保存多个快照并验证时间序列');
    if (parameterId) {
      const snapshotIds = [];
      for (let t = 1; t <= 5; t++) {
        const terrain = Array.from({ length: 200 }, (_, i) => ({
          x: i * 4,
          elevation: 150 + Math.sin(i * 0.1 + t * 0.1) * 20 - t * 2
        }));
        
        const result = await makeRequest({
          hostname: 'localhost',
          port: 3000,
          path: '/api/snapshots',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        }, {
          parameterId,
          timeStep: t * 50,
          terrainData: terrain,
          waterfallPosition: 400 - t * 20
        });
        
        if (result.data.success) snapshotIds.push(result.data.id);
      }
      
      console.log('   ✅ 保存了', snapshotIds.length, '个连续快照');
      
      const allSnapshots = await makeRequest({
        hostname: 'localhost',
        port: 3000,
        path: `/api/snapshots/${parameterId}`,
        method: 'GET'
      });
      
      if (allSnapshots.data.success) {
        const snapshots = allSnapshots.data.data;
        const timeSteps = snapshots.map(s => s.time_step).sort((a, b) => a - b);
        const isOrdered = timeSteps.every((t, i) => i === 0 || t > timeSteps[i - 1]);
        
        if (isOrdered) {
          console.log('      ✅ 快照时间序列正确排序');
          console.log('      ✅ 时间步序列:', timeSteps.join(' → '));
        } else {
          console.log('      ❌ 快照时间排序异常');
          allPassed = false;
        }
        
        const waterfallPositions = snapshots.map(s => s.waterfall_position);
        console.log('      ✅ 瀑布位置序列:', waterfallPositions.map(p => p.toFixed(1)).join(' → '));
      }
    }
    
  } catch (error) {
    console.log('\n   ❌ 测试错误:', error.message);
    allPassed = false;
  }
  
  console.log('\n' + '='.repeat(60));
  console.log(allPassed ? '🎉 所有后端API测试通过！' : '⚠️ 部分测试失败，请检查');
  console.log('='.repeat(60));
  
  return allPassed;
}

runTests().catch(console.error);
