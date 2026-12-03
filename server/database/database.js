import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDir, '../..');
const schemaPath = path.join(currentDir, 'init.sql');
let singletonConnection;

export function resolveDatabasePath(configuredPath = env.databaseFile) {
  if (!configuredPath || configuredPath === ':memory:') return configuredPath || ':memory:';
  return path.isAbsolute(configuredPath)
    ? configuredPath
    : path.resolve(projectRoot, configuredPath);
}

export function createDatabase(configuredPath = env.databaseFile) {
  const resolvedPath = resolveDatabasePath(configuredPath);
  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const connection = new Database(resolvedPath);
  connection.pragma('foreign_keys = ON');
  connection.pragma('busy_timeout = 5000');
  connection.pragma('synchronous = NORMAL');
  if (resolvedPath !== ':memory:') connection.pragma('journal_mode = WAL');
  return connection;
}

export function getDatabase() {
  if (!singletonConnection || !singletonConnection.open) {
    singletonConnection = createDatabase();
  }
  return singletonConnection;
}

export function initializeDatabase(connection = getDatabase()) {
  const schema = fs.readFileSync(schemaPath, 'utf8');
  connection.exec(schema);
  return connection;
}

export function closeDatabase(connection = getDatabase()) {
  if (connection.open) connection.close();
  if (connection === singletonConnection) singletonConnection = undefined;
}

export const databasePath = resolveDatabasePath();
