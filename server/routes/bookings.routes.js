import { Router } from 'express';
import { getDatabase } from '../database/database.js';
import { requireRole } from '../middleware/auth.middleware.js';
import { HttpError, handleSqliteError } from '../services/http-error.js';
const router=Router(), db=getDatabase();
const bookingSelect=`SELECT b.*, v.vehicle_name, v.brand, v.model, v.image_url, u.full_name AS customer_name, u.email AS customer_email FROM bookings b JOIN vehicles v ON v.id=b.vehicle_id JOIN users u ON u.id=b.customer_id`;
router.get('/mine', requireRole('customer','admin'), (req,res)=>{ const rows=db.prepare(`${bookingSelect} WHERE b.customer_id=? ORDER BY b.created_at DESC`).all(req.user.id); res.json({data:rows}); });
router.get('/', requireRole('admin'), (req,res)=>{ const {status}=req.query; const rows=status?db.prepare(`${bookingSelect} WHERE b.status=? ORDER BY b.created_at DESC`).all(status):db.prepare(`${bookingSelect} ORDER BY b.created_at DESC`).all(); res.json({data:rows}); });
router.post('/', requireRole('customer'), (req,res)=>{
 const {vehicle_id,pickup_date,return_date,customer_notes=''}=req.body;
 if(!vehicle_id||!pickup_date||!return_date) throw new HttpError(400,'vehicle_id, pickup_date and return_date are required');
 const start=new Date(`${pickup_date}T00:00:00Z`), end=new Date(`${return_date}T00:00:00Z`), today=new Date(); today.setUTCHours(0,0,0,0);
 if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||start.toISOString().slice(0,10)!==pickup_date||end.toISOString().slice(0,10)!==return_date||end<=start||start<today) throw new HttpError(400,'Choose valid dates: pickup must be today or later and return must be after pickup.');
 const vehicle=db.prepare("SELECT * FROM vehicles WHERE id=? AND availability_status='available'").get(Number(vehicle_id)); if(!vehicle) throw new HttpError(404,'Vehicle not found or unavailable');
 const days=Math.round((end-start)/86400000), total=days*Number(vehicle.price_per_day), code=`VR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,6).toUpperCase()}`;
 try { const create=db.transaction(()=>{ const result=db.prepare(`INSERT INTO bookings (booking_code,customer_id,vehicle_id,pickup_date,return_date,rental_days,price_per_day,total_amount,customer_notes) VALUES (@code,@customer,@vehicle,@pickup,@return,@days,@price,@total,@notes)`).run({code,customer:req.user.id,vehicle:Number(vehicle_id),pickup:pickup_date,return:return_date,days,price:vehicle.price_per_day,total,notes:String(customer_notes).slice(0,1000)}); return db.prepare(`${bookingSelect} WHERE b.id=?`).get(result.lastInsertRowid); }); const booking=create(); res.status(201).json({message:'Booking request submitted',data:booking}); } catch(e){handleSqliteError(e);}
});
router.get('/:id', requireRole('customer','admin'), (req,res)=>{ const row=db.prepare(`${bookingSelect} WHERE b.id=?`).get(Number(req.params.id)); if(!row) throw new HttpError(404,'Booking not found'); if(req.user.role!=='admin'&&row.customer_id!==req.user.id) throw new HttpError(403,'You cannot view this booking'); res.json({data:row}); });
router.patch('/:id/status', requireRole('admin'), (req,res)=>{ const {status,admin_notes=''}=req.body; if(!['confirmed','rejected','completed'].includes(status)) throw new HttpError(400,'Status must be confirmed, rejected or completed'); try { const result=db.prepare(`UPDATE bookings SET status=@status,admin_notes=@notes,decided_by=@admin,decision_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=@id AND status IN ('pending','confirmed')`).run({status,notes:String(admin_notes).slice(0,1000),admin:req.user.id,id:Number(req.params.id)}); if(!result.changes) throw new HttpError(409,'Booking not found or cannot transition from its current status'); res.json({message:'Booking status updated',data:db.prepare(`${bookingSelect} WHERE b.id=?`).get(Number(req.params.id))}); } catch(e){handleSqliteError(e);} });
export default router;
