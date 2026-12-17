import {useEffect,useState} from 'react';
import {loadComparativeTimeline} from '../services/predictionService';
import {ResponsiveContainer,LineChart,Line,XAxis,YAxis,CartesianGrid,Tooltip,Legend,ReferenceLine} from 'recharts';
export default function HistoricalTimeline({observations,observationId,onChange}) {
 const [rows,setRows]=useState(null),[error,setError]=useState('');
 useEffect(()=>{const c=new AbortController();loadComparativeTimeline(c.signal).then(r=>{if(!c.signal.aborted)setRows(r)}).catch(e=>{if(!c.signal.aborted)setError(e.message)});return()=>c.abort()},[]);
 const index=Math.max(0,observations.findIndex(o=>o.id===observationId));
 const selected=rows?.find(r=>r.observationId===observationId);
 const pct=v=>Number.isFinite(v)?`${v.toFixed(2)}%`:'Unavailable';
 return <section className="ts-timeline" aria-label="Historical acquisition timeline">
 <h3>Historical crop health progression</h3><p>Saved hyperspectral acquisitions · July 2022 · {observations[index].label}</p>
 <input aria-label="Acquisition day" aria-valuetext={observations[index].label} type="range" min={0} max={observations.length-1} step={1} value={index} onChange={e=>onChange(observations[Number(e.target.value)].id)}/>
 <div className="ts-day-buttons">{observations.map(o=><button key={o.id} aria-pressed={o.id===observationId} onClick={()=>onChange(o.id)}>{o.label}</button>)}</div>
 {error?<p role="alert">Timeline unavailable: {error}</p>:!rows?<p role="status">Loading saved timeline…</p>:<><div className="ts-timeline-stats"><span>V1 symptomatic <strong>{pct(selected?.v1Symptomatic)}</strong></span><span>V3 symptomatic <strong>{pct(selected?.v3Symptomatic)}</strong></span></div><div style={{height:190}}><ResponsiveContainer width="100%" height="100%"><LineChart data={rows} margin={{top:10,right:18,bottom:0,left:0}}><CartesianGrid stroke="#334155" strokeDasharray="3 3"/><XAxis dataKey="day" type="number" domain={[7,20]} ticks={[7,10,20]} stroke="#94a3b8"/><YAxis domain={[0,100]} tickFormatter={v=>`${v}%`} stroke="#94a3b8"/><Tooltip formatter={pct} contentStyle={{background:'#0f172a',border:'1px solid #475569'}}/><Legend/>{selected&&<ReferenceLine x={selected.day} stroke="#e2e8f0" strokeDasharray="4 4"/>}<Line dataKey="v1Symptomatic" name="V1 symptomatic" stroke="#38bdf8" strokeWidth={2} isAnimationActive={false}/><Line dataKey="v3Symptomatic" name="V3 symptomatic" stroke="#fb923c" strokeWidth={2} isAnimationActive={false}/></LineChart></ResponsiveContainer></div></>}
 <p>Share of classified pixels. Three observed acquisitions, not a forecast or validated disease severity. Slider steps select observations, not equal time intervals.</p></section>
}
