import { closeDatabase, getDatabase } from './database.js';
import { DEMO_ACCOUNTS, seedDemoData } from './seed-data.js';

const database = getDatabase();

try {
  seedDemoData(database);
  console.log('Seed data is ready.');
  for (const account of DEMO_ACCOUNTS) console.log(`Demo ${account.role}: ${account.email} / ${account.password}`);
  console.log(`Users: ${database.prepare('SELECT COUNT(*) AS count FROM users').get().count}`);
  console.log(`Vehicles: ${database.prepare('SELECT COUNT(*) AS count FROM vehicles').get().count}`);
  console.log(`Bookings: ${database.prepare('SELECT COUNT(*) AS count FROM bookings').get().count}`);
} catch (error) {
  console.error('Failed to seed SQLite database:', error.message);
  process.exitCode = 1;
} finally {
  closeDatabase(database);
}
