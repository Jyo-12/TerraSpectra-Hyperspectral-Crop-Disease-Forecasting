import { useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ReferenceLine } from 'recharts';
import './SpectralAnalytics.css';
const indices = [['NDVI','Vegetation vigour'],['NDRE','Chlorophyll-related'],['NDMI','Moisture-related'],['EVI','Canopy vigour'],['GNDVI','Greenness'],['MSI','Moisture stress ratio']];
const fmt = n => Number.isFinite(n) ? n.toFixed(3) : 'Unavailable';
export function summarizeSpectral(satellite) {
 if (!satellite) return null;
 const rows = satellite.geojson.features.map(f=>f.properties).filter(p=>['normal','mild','moderate','high'].includes(p.stress_class));
 if(rows.length !== satellite.summary.orchards_assessed) throw new Error('Assessed orchard count mismatch');
 const profile = indices.map(([name,label])=>{
  const values=rows.map(p=>p[`${name}_mean`]).filter(Number.isFinite);
  return {name,label,n:values.length,mean:values.length?values.reduce((a,b)=>a+b,0)/values.length:null};
 });
 const deviations=indices.slice(0,3).map(([name,label])=>{
  const threshold=satellite.summary.thresholds?.[`d${name}`];
  if(!Number.isFinite(threshold)) throw new Error(`Missing ${name} threshold`);
  const values=rows.map(p=>p[`d${name}_mean`]).filter(Number.isFinite);
  return {name,label,threshold,n:values.length,mean:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,count:values.filter(v=>v<=threshold).length};
 });
 return {profile,deviations,period:satellite.summary.period,total:rows.length};
}
export default function SpectralAnalytics({satellite,status}) {
 const result=useMemo(()=>{try{return {data:summarizeSpectral(satellite)}}catch(e){return {error:e.message}}},[satellite]);
 const a=result.data;
 return <section className="ts-spectral"><h3>Regional spectral anomalies</h3>{!a?<p>{result.error||status||'Not assessed'}</p>:<>
 <p>Sentinel-2 · {a.period} · {a.total.toLocaleString()} assessed orchards</p>
 <h4>Mean index change vs baseline</h4><p>Equal-weight orchard means; negative values indicate declines.</p>
 <div className="ts-spectral-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={a.deviations} margin={{left:0,right:4,top:8,bottom:0}}><XAxis dataKey="name" tick={{fill:'#cbd5e1',fontSize:10}}/><YAxis width={42} tick={{fill:'#94a3b8',fontSize:9}}/><ReferenceLine y={0} stroke="#94a3b8"/><Tooltip formatter={v=>fmt(v)} contentStyle={{background:'#fff',color:'#111'}}/><Bar dataKey="mean" name="Mean deviation">{a.deviations.map(d=><Cell key={d.name} fill={d.mean<0?'#fb923c':'#34d399'}/>)}</Bar></BarChart></ResponsiveContainer></div>
 <h4>Orchard mean threshold crossings</h4><p>Counts use orchard-average deviations, not the pixel-level multi-index risk rule.</p>
 <div className="ts-spectral-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={a.deviations} layout="vertical" margin={{left:0,right:8}}><XAxis type="number" allowDecimals={false} tick={{fill:'#94a3b8',fontSize:9}}/><YAxis type="category" dataKey="name" width={42} tick={{fill:'#cbd5e1',fontSize:10}}/><Tooltip contentStyle={{background:'#fff',color:'#111'}}/><Bar dataKey="count" name="Orchards at or below threshold" fill="#f59e0b"/></BarChart></ResponsiveContainer></div>
 {a.deviations.map(d=><div className="ts-spectral-row" key={d.name}><span>{d.name} ≤ {fmt(d.threshold)}</span><b>{d.count} / {d.n}</b></div>)}
 <h4>Regional spectral index profile</h4><p>Equal-weight means; indices have different scales and interpretations.</p>
 <div className="ts-spectral-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={a.profile} layout="vertical" margin={{left:0,right:8}}><XAxis type="number" tick={{fill:'#94a3b8',fontSize:9}}/><YAxis type="category" dataKey="name" width={48} tick={{fill:'#cbd5e1',fontSize:9}}/><Tooltip formatter={v=>fmt(v)} contentStyle={{background:'#fff',color:'#111'}}/><Bar dataKey="mean" name="Mean index" fill="#38bdf8"/></BarChart></ResponsiveContainer></div>
 {a.profile.map(d=><div className="ts-spectral-row" key={d.name}><span>{d.name} · {d.label}</span><b title={`${d.n} valid orchards`}>{fmt(d.mean)}</b></div>)}
 <div className="ts-spectral-warning"><b>Chemical diagnosis: Undetermined</b><p>These indicators screen vegetation condition. They do not identify specific chemicals, nutrient deficiencies or confirmed disease. Thresholds are exploratory.</p></div>
 </>}</section>;
}
