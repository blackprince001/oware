import type { MoveEntry } from "../lib/protocol";
import { humanPit } from "../lib/pit";

interface Props {
  history: MoveEntry[];
  agentName: string;
  analysing: boolean;
}

export function MoveHistory({ history, agentName, analysing }: Props) {
  return (
    <section className="rounded-3xl bg-tile p-6">
      <h2 className="text-lg font-semibold">All {history.length} moves</h2>
      <p className="text-muted" aria-live="polite">
        {analysing
          ? "AlphaZero is checking your moves…"
          : "Where AlphaZero would have played differently, its pit is shown on the right."}
      </p>
      <ol className="mt-4 grid max-h-96 gap-x-10 overflow-y-auto pr-2 sm:grid-cols-2">
        {history.map((m) => {
          const differs = m.az_hint !== undefined && m.az_hint !== null && m.az_hint !== m.pit;
          return (
            <li key={m.ply} className="flex min-h-9 items-center gap-3 tabular-nums">
              <span className="w-7 text-sm text-muted">{m.ply + 1}</span>
              <span className={m.by === "south" ? "font-semibold" : "text-muted"}>
                {m.by === "south" ? "You" : agentName}, pit {humanPit(m.pit)}
              </span>
              {m.captured > 0 && <span className="font-semibold text-you">+{m.captured}</span>}
              {differs && <span className="ml-auto text-sm text-muted">pit {humanPit(m.az_hint)}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
