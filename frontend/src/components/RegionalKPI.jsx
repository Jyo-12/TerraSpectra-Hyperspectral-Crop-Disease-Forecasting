import './RegionalKPI.css';
export const fmt=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'Not assessed';
export default function RegionalKPI({inventory,analytics,inventoryPending,status,region}){
 const a=analytics;
 const area=n=>Number.isFinite(n)?`${fmt(n)} ha`:'Not assessed';
 const cards=[['Mapped area',inventoryPending?'Unavailable':area(inventory.mappedArea),'OSM polygons','#60a5fa'],['Apple-tagged area',inventoryPending?'Unavailable':area(inventory.appleArea),'OSM apple polygons','#34d399'],['Assessed area',area(a?.assessed),'Sufficient satellite data','#a78bfa'],['Estimated area at risk',area(a?.risk),a?`${fmt(a.risk*2.47105381)} acres · flagged orchards`:status,'#f87171'],['Area at risk',Number.isFinite(a?.percent)?`${fmt(a.percent)}%`:'Not assessed','Of valid observed assessed area','#fb923c'],['Flagged orchards',a?fmt(a.flagged,0):'Not assessed',a?`Satellite period ${a.period}`:status,'#facc15']];
 return <section className="ts-kpis" aria-label="Regional satellite intelligence"><div className="ts-kpi-heading">REGIONAL SATELLITE INTELLIGENCE · {region} · {a?.period||status}</div><div className="ts-kpi-grid">{cards.map(([label,value,note,color])=><article key={label} style={{borderTopColor:color}}><span>{label}</span><strong style={{color}}>{value}</strong><small>{note}</small></article>)}</div></section>;
}
