import type { LeaderboardEntry, StandingsEntry } from "../lib/games";
import { agentName, percent } from "../lib/labels";

export function WinBar({ wins, draws, losses }: { wins: number; draws: number; losses: number }) {
  return (
    <div className="flex h-3 w-full gap-1 overflow-hidden rounded-full">
      <Share of={wins} className="bg-[#a89368]" />
      <Share of={draws} className="bg-soft" />
      <Share of={losses} className="bg-[#7b8794]" />
    </div>
  );
}

function Share({ of, className }: { of: number; className: string }) {
  return of > 0 ? <div className={`rounded-full ${className}`} style={{ flexGrow: of, flexBasis: 0 }} /> : null;
}

export function StandingsTable({ rows }: { rows: StandingsEntry[] }) {
  return (
    <div className="overflow-x-auto rounded-3xl bg-tile px-3 py-4">
      <table className="w-full tabular-nums">
        <thead className="text-left text-[15px] text-muted">
          <tr className="[&>th]:px-3 [&>th]:pb-2 [&>th]:font-medium">
            <th>Agent</th>
            <th className="text-right">Won</th>
            <th className="text-right">Drawn</th>
            <th className="text-right">Lost</th>
            <th className="min-w-36">
              <span className="sr-only">Record</span>
            </th>
            <th className="text-right">Win rate</th>
            <th className="whitespace-nowrap text-right">Avg moves</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.agent} className="[&>td]:px-3 [&>td]:py-2.5">
              <td className="whitespace-nowrap font-semibold">
                <span className="mr-3 inline-block w-4 text-muted">{i + 1}</span>
                {agentName(r.agent)}
              </td>
              <td className="text-right">{r.wins}</td>
              <td className="text-right">{r.draws}</td>
              <td className="text-right">{r.losses}</td>
              <td>
                <WinBar wins={r.wins} draws={r.draws} losses={r.losses} />
              </td>
              <td className="text-right font-semibold">{r.win_pct}%</td>
              <td className="text-right text-muted">{r.avg_plies}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Matchups({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {entries.map((e) => (
        <div key={`${e.south}-${e.north}`} className="flex flex-col gap-3 rounded-3xl bg-tile p-5">
          <div className="flex justify-between gap-3 text-lg font-semibold">
            <span className="text-you">{agentName(e.south)}</span>
            <span className="text-right text-them">{agentName(e.north)}</span>
          </div>
          <WinBar wins={e.south_wins} draws={e.draws} losses={e.north_wins} />
          <div className="flex justify-between gap-3 tabular-nums text-muted">
            <span>
              {e.south_wins} ({percent(e.south_wins, e.games)})
            </span>
            <span>
              {e.games} played, {e.draws} drawn
            </span>
            <span>
              {e.north_wins} ({percent(e.north_wins, e.games)})
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
