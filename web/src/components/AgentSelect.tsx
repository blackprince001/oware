import type { AgentEntry } from "../lib/protocol";
import { Select } from "./Select";

interface Props {
  label: string;
  agents: AgentEntry[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  className?: string;
}

export function AgentSelect({ agents, ...rest }: Props) {
  const options = agents.map((a) => ({
    value: a.id,
    label: a.name,
    detail: a.description,
    aside: a.est_elo === null ? undefined : `Elo ${a.est_elo}`,
  }));
  return <Select options={options} {...rest} />;
}
