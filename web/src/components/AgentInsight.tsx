import type { AgentMoveMsg } from "../lib/protocol";
import { humanPit } from "../lib/pit";

interface Props {
  move: AgentMoveMsg;
  agentName: string;
}

export function AgentInsight({ move, agentName }: Props) {
  const scores = move.extras?.scores as (number | null)[] | undefined;
  const depth = move.extras?.depth_reached as number | undefined;
  const nodes = move.extras?.nodes as number | undefined;

  return (
    <section className="flex flex-wrap items-end justify-between gap-6 rounded-3xl bg-tile p-6">
      <div>
        <h2 className="text-lg font-semibold">
          {agentName} played pit {humanPit(move.pit)}
        </h2>
        <p className="text-muted">
          {depth !== undefined && nodes !== undefined
            ? `Looked ${depth} moves ahead, ${nodes.toLocaleString()} positions`
            : `Took ${move.thought_ms} ms`}
        </p>
      </div>
      {scores && <PitScores scores={scores} chosen={move.pit} />}
    </section>
  );
}

function PitScores({ scores, chosen }: { scores: (number | null)[]; chosen: number }) {
  const legal = scores.filter((s): s is number => s !== null && isFinite(s));
  const low = Math.min(...legal);
  const range = Math.max(...legal) - low || 1;
  return (
    <ol className="flex h-20 items-end gap-2" aria-label="How it rated each pit">
      {scores.map((s, i) => {
        const rated = s !== null && isFinite(s);
        return (
          <li key={i} className="flex h-full w-8 flex-col items-center justify-end gap-1">
            <span
              className={`w-full rounded-lg transition-[height] duration-300 ${i === chosen ? "bg-ink" : "bg-soft"}`}
              style={{ height: rated ? `${20 + ((s - low) / range) * 50}%` : 4 }}
            />
            <span className={`text-sm tabular-nums ${i === chosen ? "font-semibold" : "text-muted"}`}>{i + 1}</span>
          </li>
        );
      })}
    </ol>
  );
}
