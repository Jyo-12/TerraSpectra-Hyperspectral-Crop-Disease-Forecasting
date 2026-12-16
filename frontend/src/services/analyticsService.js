export const categories = [ ['normal','Normal','#22c55e'], ['mild','Mild','#eab308'], ['moderate','Moderate','#f97316'], ['high','High','#ef4444'], ['insufficient_data','Insufficient','#94a3b8'] ];
export function calculateRegionalAnalytics(satellite) {
 if (!satellite) return null;
 const rows = satellite.geojson.features.map(f=>f.properties);
 const classes = categories.map(([id,name,color])=>({id,name,color,count:0,area:0}));
 let assessed=0, observed=0, risk=0, flagged=0, flaggedArea=0;
 const ids=new Set();
 for(const p of rows){
  const c=classes.find(c=>c.id===p.stress_class), a=p.area_hectares;
  if(!c || !p.farm_id || ids.has(p.farm_id) || !Number.isFinite(a) || a<=0) throw new Error('Invalid orchard record');
  ids.add(p.farm_id); c.count++; c.area+=a;
  if(c.id==='insufficient_data') continue;
  const v=p.coverage, f=p.anomaly_fraction;
  if(![v,f].every(n=>Number.isFinite(n)&&n>=0&&n<=1)) throw new Error('Invalid satellite fractions');
  assessed+=a; observed+=a*v;
  if(c.id!=='normal'){flagged++; flaggedArea+=a; risk+=a*v*f;}
 }
 if(rows.length!==satellite.summary.orchards_total || classes.some(c=>c.count!==satellite.summary.class_counts[c.id])) throw new Error('Satellite counts do not reconcile');
 return {classes,assessed,observed,risk,flagged,flaggedArea,percent:observed>0?100*risk/observed:null,period:satellite.summary.period};
}
