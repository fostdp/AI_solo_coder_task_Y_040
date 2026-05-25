const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'waterfall.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS parameters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      water_flow REAL NOT NULL,
      rock_hardness REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS terrain_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parameter_id INTEGER,
      time_step INTEGER NOT NULL,
      terrain_data TEXT NOT NULL,
      waterfall_position REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (parameter_id) REFERENCES parameters(id)
    )
  `);
});

function saveParameters(waterFlow, rockHardness) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO parameters (water_flow, rock_hardness) VALUES (?, ?)',
      [waterFlow, rockHardness],
      function(err) {
        if (err) reject(err);
        else resolve(this.lastID);
      }
    );
  });
}

function saveTerrainSnapshot(parameterId, timeStep, terrainData, waterfallPosition) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO terrain_snapshots (parameter_id, time_step, terrain_data, waterfall_position) VALUES (?, ?, ?, ?)',
      [parameterId, timeStep, JSON.stringify(terrainData), waterfallPosition],
      function(err) {
        if (err) reject(err);
        else resolve(this.lastID);
      }
    );
  });
}

function getParameters() {
  return new Promise((resolve, reject) => {
    db.all(
      'SELECT * FROM parameters ORDER BY created_at DESC LIMIT 10',
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
}

function getTerrainSnapshots(parameterId) {
  return new Promise((resolve, reject) => {
    db.all(
      'SELECT * FROM terrain_snapshots WHERE parameter_id = ? ORDER BY time_step',
      [parameterId],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows.map(row => ({
          ...row,
          terrain_data: JSON.parse(row.terrain_data)
        })));
      }
    );
  });
}

module.exports = {
  saveParameters,
  saveTerrainSnapshot,
  getParameters,
  getTerrainSnapshots
};
