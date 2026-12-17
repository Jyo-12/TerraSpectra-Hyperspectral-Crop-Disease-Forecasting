import {useEffect, useState} from "react";
import {getHealth} from "../services/apiClient.js";
export default function useBackendHealth() {
  const [state,setState] = useState({status:"checking"});
  useEffect(() => {
    let active = true, timer, controller;
    async function check() {
      controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const data = await getHealth(controller.signal);
        if (active) setState({status:data.status === "ok" ? "online" : "degraded", data});
      } catch (error) {
        if (active) setState({status:"offline",error:error.message});
      } finally {
        clearTimeout(timeout);
        if (active) timer = setTimeout(check, 15000);
      }
    }
    check();
    return () => {active=false;clearTimeout(timer);controller?.abort();};
  }, []);
  return state;
}
