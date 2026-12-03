import { closeDatabase, getDatabase, initializeDatabase, databasePath } from './database.js';

const database = getDatabase();
try {
  initializeDatabase(database);
  console.log(`SQLite database initialized successfully: ${databasePath}`);
} catch (error) {
  console.error('Failed to initialize SQLite database:', error.message);
  process.exitCode = 1;
} finally {
  closeDatabase(database);
}
