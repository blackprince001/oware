import type { Kind, Scope } from "../lib/games";
import { Segmented } from "./Segmented";

const SCOPES = [
  { value: "mine", label: "Mine" },
  { value: "all", label: "Everyone" },
] as const;

const KIND_LABELS: Record<Kind, string> = { all: "All", human: "You vs AI", friend: "Friends", match: "AI vs AI" };

export function ScopeToggle({ scope, onChange }: { scope: Scope; onChange: (s: Scope) => void }) {
  return <Segmented<Scope> label="Whose games" options={SCOPES} value={scope} onChange={onChange} />;
}

export function KindToggle({
  kind,
  kinds,
  onChange,
}: {
  kind: Kind;
  kinds: Kind[];
  onChange: (k: Kind) => void;
}) {
  return (
    <Segmented
      label="Kind of game"
      options={kinds.map((k) => ({ value: k, label: KIND_LABELS[k] }))}
      value={kind}
      onChange={onChange}
    />
  );
}
