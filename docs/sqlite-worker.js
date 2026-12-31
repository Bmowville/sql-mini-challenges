// A new worker and an empty SQLite database for every run.
importScripts("vendor/sqljs/sql-wasm.js");
onmessage = async ({ data }) => {
  let db;
  try {
    const SQLite = await initSqlJs({ locateFile: file => "vendor/sqljs/" + file });
    db = new SQLite.Database();
    db.run(data.tables);
    const sets = [];
    let count = 0;
    let size = 0;
    for (const stmt of db.iterateStatements(data.query)) {
      const columns = stmt.getColumnNames();
      const rows = [];
      while (stmt.step()) {
        const row = stmt.get();
        size += JSON.stringify(row).length;
        if (++count > 1000 || size > 500000 || sets.length >= 10) {
          throw new Error("Try a smaller result. Use LIMIT to show fewer rows.");
        }
        rows.push(row);
      }
      if (columns.length) sets.push({ columns, rows });
    }
    postMessage({ sets });
  } catch (error) {
    postMessage({ error: error.message });
  } finally {
    if (db) db.close();
  }
};
