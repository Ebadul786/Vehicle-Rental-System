import { useEffect, useState } from 'react';
import { CarFront, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, errorMessage, money } from '../../services/api.js';
import StatusPill from '../../components/StatusPill.jsx';

const CATEGORIES = ['Luxury Cars','Sports Cars','SUVs','Sedans','Hatchbacks','Electric Vehicles'];
const FUELS = ['Petrol','Diesel','Electric','Hybrid','CNG'];
const STATUSES = ['available','unavailable','maintenance'];
const emptyVehicle = {vehicle_name:'',brand:'',model:'',registration_number:'',category:'Sedans',manufacturing_year:new Date().getFullYear(),fuel_type:'Petrol',transmission_type:'Automatic',seating_capacity:5,price_per_day:'',description:'',image_url:'',availability_status:'available'};
export default function AdminVehicles(){
  const [cars,setCars]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [form,setForm]=useState(null),[saving,setSaving]=useState(false),[formError,setFormError]=useState('');
  const message=errorMessage;
  const load=()=>api.get('/vehicles',{params:{availability:'all',limit:50,sort:'name'}}).then(r=>{setCars(r.data.data||[]);setError('')}).catch(err=>setError(message(err))).finally(()=>setLoading(false));
  useEffect(()=>{load()},[]);
  const change=e=>setForm({...form,[e.target.name]:e.target.value});
  const openForm=car=>{setFormError('');setNotice('');setForm(car?{...emptyVehicle,...car,image_url:car.image_url||''}:{...emptyVehicle});window.scrollTo({top:0,behavior:'smooth'})};
  const save=async e=>{
    e.preventDefault();setSaving(true);setFormError('');
    const body={};Object.keys(emptyVehicle).forEach(k=>{body[k]=typeof form[k]==='string'?form[k].trim():form[k]});
    body.manufacturing_year=Number(body.manufacturing_year);body.seating_capacity=Number(body.seating_capacity);body.price_per_day=Number(body.price_per_day);
    try{
      if(form.id)await api.patch(`/vehicles/${form.id}`,body);else await api.post('/vehicles',body);
      setNotice(form.id?`${body.vehicle_name} updated.`:`${body.vehicle_name} added.`);setForm(null);await load();
    }catch(err){
      const text=message(err);
      setFormError(/UNIQUE/i.test(text)?'Another vehicle already uses this registration number.':/CHECK|constraint/i.test(text)?'Please check the values entered — one of them is not allowed.':text);
    }finally{setSaving(false)}
  };
  const remove=async car=>{
    if(!window.confirm(`Delete ${car.vehicle_name}? This cannot be undone.`))return;
    setNotice('');setError('');
    try{await api.delete(`/vehicles/${car.id}`);setNotice(`${car.vehicle_name} deleted.`);await load()}
    catch(err){const text=message(err);setError(/FOREIGN|constraint/i.test(text)?`${car.vehicle_name} has bookings, so it cannot be deleted. Set it to unavailable instead.`:text)}
  };
  return <section>
    {form&&<form className="form-card admin-form" onSubmit={save}>
      <h2>{form.id?`Edit ${form.vehicle_name}`:'Add a vehicle'}</h2>
      <div className="admin-fields">
        <label>Vehicle name<input required minLength="2" maxLength="100" name="vehicle_name" value={form.vehicle_name} onChange={change}/></label>
        <label>Brand<input required maxLength="60" name="brand" value={form.brand} onChange={change}/></label>
        <label>Model<input required maxLength="60" name="model" value={form.model} onChange={change}/></label>
        <label>Registration number<input required name="registration_number" value={form.registration_number} onChange={change}/></label>
        <label>Category<select name="category" value={form.category} onChange={change}>{CATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Year<input required type="number" min="1950" max="2100" name="manufacturing_year" value={form.manufacturing_year} onChange={change}/></label>
        <label>Fuel<select name="fuel_type" value={form.fuel_type} onChange={change}>{FUELS.map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Transmission<select name="transmission_type" value={form.transmission_type} onChange={change}><option>Automatic</option><option>Manual</option></select></label>
        <label>Seats<input required type="number" min="1" max="20" name="seating_capacity" value={form.seating_capacity} onChange={change}/></label>
        <label>Price per day (₹)<input required type="number" min="1" step="any" name="price_per_day" value={form.price_per_day} onChange={change}/></label>
        <label>Status<select name="availability_status" value={form.availability_status} onChange={change}>{STATUSES.map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Photo link (https)<input type="url" pattern="https://.*" placeholder="https://…" name="image_url" value={form.image_url} onChange={change}/></label>
        <label className="admin-wide">Description<textarea rows="3" maxLength="500" name="description" value={form.description} onChange={change}/></label>
      </div>
      {formError&&<p className="form-error">{formError}</p>}
      <div className="admin-actions"><button className="btn" disabled={saving}>{saving?'Saving…':form.id?'Save changes':'Add vehicle'}</button><button type="button" className="btn btn-outline" onClick={()=>setForm(null)}>Cancel</button></div>
    </form>}
    <div className="admin-bar"><span>{cars.length} vehicle{cars.length===1?'':'s'}</span>{!form&&<button className="btn btn-small" onClick={()=>openForm(null)}><Plus size={15}/> Add vehicle</button>}</div>
    {notice&&<p className="notice notice-ok">{notice}</p>}{error&&<p className="notice">{error}</p>}
    {loading?<p className="loading">Loading vehicles…</p>:cars.length?<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Vehicle</th><th>Registration</th><th>Category</th><th>Price / day</th><th>Status</th><th></th></tr></thead><tbody>
      {cars.map(c=><tr key={c.id}><td><div className="admin-car">{c.image_url?<img src={c.image_url} alt=""/>:<span className="admin-noimg"><CarFront size={18}/></span>}<div><b>{c.vehicle_name}</b><small>{c.brand} · {c.manufacturing_year}</small></div></div></td><td>{c.registration_number}</td><td>{c.category}</td><td>{money(c.price_per_day)}</td><td><StatusPill value={c.availability_status}/></td><td className="admin-row-actions"><button onClick={()=>openForm(c)} aria-label={`Edit ${c.vehicle_name}`}><Pencil size={15}/> Edit</button><button className="danger" onClick={()=>remove(c)} aria-label={`Delete ${c.vehicle_name}`}><Trash2 size={15}/> Delete</button></td></tr>)}
    </tbody></table></div>:<div className="empty"><CarFront size={36}/><h3>No vehicles yet</h3><p>Add your first vehicle to get started.</p></div>}
  </section>
}
