import { Router } from 'express';
import { getDatabase } from '../database/database.js';
import { requireRole } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { HttpError, handleSqliteError } from '../services/http-error.js';
const router = Router();
const db = getDatabase();
const categories = ['Luxury Cars','Sports Cars','SUVs','Sedans','Hatchbacks','Electric Vehicles'];
const fields = ['vehicle_name','brand','model','registration_number','category','manufacturing_year','fuel_type','transmission_type','seating_capacity','price_per_day','description','image_url','availability_status'];
const pick = (body) => Object.fromEntries(fields.filter(k => body[k] !== undefined).map(k => [k, body[k]]));
router.get('/', (req,res) => {
  const { search='', category, minPrice, maxPrice, sort='newest', availability='available', page='1', limit='12' } = req.query;
  const p = Math.max(1, Number(page)||1), take = Math.min(50, Math.max(1, Number(limit)||12));
  // availability=all lists every vehicle (used by the admin screen); the public site only sees available ones.
  const where = ['1=1']; const params = {};
  if (availability !== 'all') { where.push('availability_status = @availability'); params.availability = availability; }
  if (category) { where.push('category = @category'); params.category=category; }
  if (search.trim()) { where.push('(vehicle_name LIKE @search OR brand LIKE @search OR model LIKE @search)'); params.search=`%${search.trim()}%`; }
  if (minPrice !== undefined) { where.push('price_per_day >= @minPrice'); params.minPrice=Number(minPrice); }
  if (maxPrice !== undefined) { where.push('price_per_day <= @maxPrice'); params.maxPrice=Number(maxPrice); }
  const order = ({'price-low':'price_per_day ASC','price-high':'price_per_day DESC','name':'vehicle_name ASC','newest':'created_at DESC'})[sort] || 'created_at DESC';
  const total = db.prepare(`SELECT COUNT(*) n FROM vehicles WHERE ${where.join(' AND ')}`).get(params).n;
  const rows = db.prepare(`SELECT * FROM vehicles WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT @take OFFSET @skip`).all({...params,take,skip:(p-1)*take});
  res.json({ data: rows, pagination:{ page:p, limit:take, total, pages:Math.ceil(total/take) } });
});
router.get('/:id', (req,res) => { const row=db.prepare('SELECT * FROM vehicles WHERE id=?').get(Number(req.params.id)); if(!row) throw new HttpError(404,'Vehicle not found'); res.json({data:row}); });
router.post('/', requireRole('admin'), validateBody(['vehicle_name','brand','model','registration_number','category','manufacturing_year','fuel_type','transmission_type','seating_capacity','price_per_day']), (req,res) => {
  const data=pick(req.body); if(!categories.includes(data.category)) throw new HttpError(400,'Invalid vehicle category');
  try { const keys=Object.keys(data), result=db.prepare(`INSERT INTO vehicles (${keys.join(',')}) VALUES (${keys.map(k=>'@'+k).join(',')})`).run(data); res.status(201).json({message:'Vehicle created',data:db.prepare('SELECT * FROM vehicles WHERE id=?').get(result.lastInsertRowid)}); } catch(e){handleSqliteError(e);}
});
router.patch('/:id', requireRole('admin'), (req,res) => {
  const data=pick(req.body); if(!Object.keys(data).length) throw new HttpError(400,'No valid vehicle fields supplied');
  if(data.category && !categories.includes(data.category)) throw new HttpError(400,'Invalid vehicle category');
  try { const result=db.prepare(`UPDATE vehicles SET ${Object.keys(data).map(k=>`${k}=@${k}`).join(',')} WHERE id=@id`).run({...data,id:Number(req.params.id)}); if(!result.changes) throw new HttpError(404,'Vehicle not found'); res.json({message:'Vehicle updated',data:db.prepare('SELECT * FROM vehicles WHERE id=?').get(Number(req.params.id))}); } catch(e){handleSqliteError(e);}
});
router.delete('/:id', requireRole('admin'), (req,res) => { try { const result=db.prepare('DELETE FROM vehicles WHERE id=?').run(Number(req.params.id)); if(!result.changes) throw new HttpError(404,'Vehicle not found'); res.json({message:'Vehicle deleted'}); } catch(e){handleSqliteError(e);} });
export default router;
