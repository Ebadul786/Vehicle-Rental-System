import { Router } from 'express';
import { getDatabase } from '../database/database.js';
import { requireRole } from '../middleware/auth.middleware.js';
import { HttpError } from '../services/http-error.js';
const router=Router(),db=getDatabase();
router.get('/',requireRole('admin'),(req,res)=>{const q=`%${String(req.query.search||'').trim()}%`;const rows=db.prepare(`SELECT id,full_name,email,phone,role,account_status,created_at FROM users WHERE role='customer' AND (full_name LIKE ? OR email LIKE ?) ORDER BY created_at DESC`).all(q,q);res.json({data:rows});});
router.patch('/:id/status',requireRole('admin'),(req,res)=>{const {account_status}=req.body;if(!['active','inactive','suspended'].includes(account_status))throw new HttpError(400,'Invalid account status');const result=db.prepare("UPDATE users SET account_status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND role='customer'").run(account_status,Number(req.params.id));if(!result.changes)throw new HttpError(404,'Customer not found');res.json({message:'Customer status updated'});});
export default router;
