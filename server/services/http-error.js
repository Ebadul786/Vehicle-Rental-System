export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function handleSqliteError(error) {
  if (error.code === 'SQLITE_CONSTRAINT_TRIGGER' || error.code === 'SQLITE_CONSTRAINT_CHECK' || error.code === 'SQLITE_CONSTRAINT_UNIQUE' || error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    throw new HttpError(409, error.message || 'The requested operation conflicts with existing records.');
  }
  throw error;
}
