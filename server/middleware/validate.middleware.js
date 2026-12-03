export function validateBody(required = []) {
  return (req, res, next) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) return res.status(400).json({ message: 'A JSON request body is required.' });
    const missing = required.filter((key) => req.body[key] === undefined || req.body[key] === null || req.body[key] === '');
    if (missing.length) return res.status(400).json({ message: `Missing required fields: ${missing.join(', ')}` });
    next();
  };
}
