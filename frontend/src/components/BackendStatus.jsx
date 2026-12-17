import useBackendHealth from "../hooks/useBackendHealth.js";
export default function BackendStatus() {
  const {status,data} = useBackendHealth();
  const ready = status === "online" && data?.models_ready === true && data?.inference_ready === true;
  const label = ready ? "Backend online | Models ready" : status === "online" ? "Backend online | Models not ready" : status === "checking" ? "Checking backend..." : status === "degraded" ? "Backend degraded" : "Backend offline | Historical mode available";
  return <span role="status" style={{marginLeft:"auto",fontSize:12,padding:"7px 10px",border:"1px solid #475569",borderRadius:8,color:ready?"#34d399":"#fbbf24"}}>{label}</span>;
}
