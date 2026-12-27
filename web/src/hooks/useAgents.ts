import { useEffect, useState } from "react";
import { apiUrl } from "../lib/api";
import type { AgentEntry } from "../lib/protocol";

/** Null until the server answers. That answer also sets the cookie that ties games to this browser. */
export function useAgents(): AgentEntry[] | null {
  const [agents, setAgents] = useState<AgentEntry[] | null>(null);
  useEffect(() => {
    fetch(apiUrl("/agents"), { credentials: "include" })
      .then((r) => r.json())
      .then(setAgents, () => setAgents([]));
  }, []);
  return agents;
}
