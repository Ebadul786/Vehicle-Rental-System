import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { getDatabase } from '../database/database.js';
import { requireAuth, signToken } from '../middleware/auth.middleware.js';
import { HttpError } from '../services/http-error.js';

const router = Router();
const db = getDatabase();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const safeUser = (u) => ({ id:u.id, full_name:u.full_name, email:u.email, phone:u.phone, role:u.role, account_status:u.account_status, created_at:u.created_at });
const issueToken = (u) => signToken({ sub:String(u.id), role:u.role, email:u.email });

// One-time reset tokens are stored only as SHA-256 hashes.
db.exec(`CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_password_reset_user ON password_reset_tokens(user_id, expires_at);`);

router.post('/register', (req,res) => {
  const fullName=String(req.body.full_name||'').trim();
  const email=String(req.body.email||'').trim().toLowerCase();
  const phone=String(req.body.phone||'').trim()||null;
  const password=String(req.body.password||'');
  if(fullName.length<2||fullName.length>100) throw new HttpError(400,'Full name must contain 2–100 characters');
  if(!emailPattern.test(email)||email.length>254) throw new HttpError(400,'Enter a valid email address');
  if(password.length<8||password.length>72) throw new HttpError(400,'Password must contain 8–72 characters');
  if(phone&&phone.length>20) throw new HttpError(400,'Phone number is too long');
  try {
    const result=db.prepare("INSERT INTO users(full_name,email,phone,password_hash,role) VALUES(?,?,?,?, 'customer')")
      .run(fullName,email,phone,bcrypt.hashSync(password,12));
    const user=db.prepare('SELECT * FROM users WHERE id=?').get(result.lastInsertRowid);
    res.status(201).json({message:'Account created',user:safeUser(user),token:issueToken(user)});
  } catch(e) { if(e.code==='SQLITE_CONSTRAINT_UNIQUE') throw new HttpError(409,'Email or phone number is already registered'); throw e; }
});

router.post('/login',(req,res)=>{
  const email=String(req.body.email||'').trim().toLowerCase();
  const password=String(req.body.password||'');
  if(!email||!password) throw new HttpError(400,'Email and password are required');
  const user=db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if(!user||!bcrypt.compareSync(password,user.password_hash)) throw new HttpError(401,'Invalid email or password');
  if(user.account_status!=='active') throw new HttpError(403,'This account is not active');
  res.json({message:'Login successful',user:safeUser(user),token:issueToken(user)});
});

router.get('/me',requireAuth,(req,res)=>{
  const user=db.prepare('SELECT id,full_name,email,phone,role,account_status,created_at FROM users WHERE id=?').get(req.user.id);
  if(!user||user.account_status!=='active') throw new HttpError(401,'Account is unavailable');
  res.json({user});
});

router.patch('/profile',requireAuth,(req,res)=>{
  const fullName=String(req.body.full_name||'').trim();
  const phone=String(req.body.phone||'').trim()||null;
  if(fullName.length<2||fullName.length>100) throw new HttpError(400,'Full name must contain 2–100 characters');
  if(phone&&phone.length>20) throw new HttpError(400,'Phone number is too long');
  try { db.prepare("UPDATE users SET full_name=?,phone=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(fullName,phone,req.user.id); }
  catch(e){if(e.code==='SQLITE_CONSTRAINT_UNIQUE')throw new HttpError(409,'Phone number is already in use');throw e;}
  res.json({message:'Profile updated',user:db.prepare('SELECT id,full_name,email,phone,role,account_status,created_at FROM users WHERE id=?').get(req.user.id)});
});

router.post('/change-password',requireAuth,(req,res)=>{
  const current=String(req.body.current_password||''), next=String(req.body.new_password||'');
  if(next.length<8||next.length>72) throw new HttpError(400,'New password must contain 8–72 characters');
  const user=db.prepare('SELECT password_hash FROM users WHERE id=?').get(req.user.id);
  if(!user||!bcrypt.compareSync(current,user.password_hash)) throw new HttpError(400,'Current password is incorrect');
  db.prepare("UPDATE users SET password_hash=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(bcrypt.hashSync(next,12),req.user.id);
  res.json({message:'Password changed successfully'});
});

router.post('/forgot-password',(req,res)=>{
  const email=String(req.body.email||'').trim().toLowerCase();
  if(!emailPattern.test(email)) throw new HttpError(400,'Enter a valid email address');
  const user=db.prepare("SELECT id FROM users WHERE email=? AND account_status='active'").get(email);
  let developmentResetToken;
  if(user){
    const raw=randomBytes(32).toString('hex');
    const hash=createHash('sha256').update(raw).digest('hex');
    db.prepare('INSERT INTO password_reset_tokens(user_id,token_hash,expires_at) VALUES(?,?,?)')
      .run(user.id,hash,new Date(Date.now()+15*60*1000).toISOString());
    // Local development convenience only. Production must deliver the token through a verified email provider.
    if(process.env.NODE_ENV!=='production') developmentResetToken=raw;
  }
  const response={message:'If an active account exists, password reset instructions will be sent.'};
  if(developmentResetToken) response.development_reset_token=developmentResetToken;
  res.json(response);
});

router.post('/reset-password',(req,res)=>{
  const token=String(req.body.token||''), password=String(req.body.new_password||'');
  if(!token) throw new HttpError(400,'Reset token is required');
  if(password.length<8||password.length>72) throw new HttpError(400,'Password must contain 8–72 characters');
  const hash=createHash('sha256').update(token).digest('hex');
  const record=db.prepare(`SELECT id,user_id FROM password_reset_tokens WHERE token_hash=? AND used_at IS NULL AND expires_at>?`).get(hash,new Date().toISOString());
  if(!record) throw new HttpError(400,'Reset token is invalid or expired');
  const complete=db.transaction(()=>{
    db.prepare("UPDATE users SET password_hash=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(bcrypt.hashSync(password,12),record.user_id);
    db.prepare("UPDATE password_reset_tokens SET used_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=? AND used_at IS NULL").run(record.user_id);
  });
  complete();
  res.json({message:'Password reset successfully. Please log in.'});
});

export default router;
