import { useEffect, useState } from "react";
import { KindToggle, ScopeToggle } from "../components/Filters";
import { Notice, Shell } from "../components/Shell";
import { Matchups, StandingsTable, WinBar } from "../components/Standings";
import { useHashRoute } from "../hooks/useHashRoute";
import { fetchStats, type Kind, type Scope, type Stats, type StatsByAgent } from "../lib/games";
import { agentName, percent, plural, reasonLabel, resultLabel, timeAgo } from "../lib/labels";

interface Props {
  scope: Scope;
  kind: Kind;
}

export function StatsPage({ scope, kind }: Props) {
  const [, navigate] = useHashRoute();
  const [stats, setStats] = useState<Stats | null>(null);
  const isMatch = kind === "match";

  useEffect(() => {
    let stale = false;
    setStats(null);
    fetchStats(scope, kind).then((s) => !stale && setStats(s));
    return () => {
      stale = true;
    };
  }, [scope, kind]);

  const empty = isMatch
    ? "No AI vs AI matches yet."
    : scope === "mine"
      ? "Finish a game and your numbers will show up here."
      : "Nobody has finished a game yet.";

  return (
    <Shell page="stats" title="Stats">
      <div className="flex flex-wrap items-center gap-3">
        <KindToggle
          kind={kind}
          kinds={["human", "match"]}
          onChange={(k) => navigate(`/stats?scope=${scope}&kind=${k}`)}
        />
        {!isMatch && <ScopeToggle scope={scope} onChange={(s) => navigate(`/stats?scope=${s}&kind=${kind}`)} />}
      </div>

      {stats === null && <Notice>Loading…</Notice>}
      {stats?.totals.games === 0 && <Notice>{empty}</Notice>}
      {stats !== null && stats.totals.games > 0 && (
        <>
          {isMatch ? <MatchStats stats={stats} /> : <HumanStats stats={stats} scope={scope} />}
          <Endings stats={stats} />
          <Recent stats={stats} scope={scope} />
        </>
      )}
    </Shell>
  );
}

function HumanStats({ stats, scope }: { stats: Stats; scope: Scope }) {
  const { games, human_wins, agent_wins, draws, avg_plies, unique_clients } = stats.totals;
  const humans = scope === "mine" ? "You" : "People";
  return (
    <>
      <section className="flex flex-col gap-5 rounded-3xl bg-tile p-6">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <Figure big value={percent(human_wins, games)} label={`${humans} won`} />
          <div className="flex flex-wrap gap-x-10 gap-y-4">
            <Figure value={games} label="games" />
            <Figure value={avg_plies} label="moves a game" />
            {scope === "all" && <Figure value={unique_clients} label="players" />}
          </div>
        </div>
        <WinBar wins={human_wins} draws={draws} losses={agent_wins} />
        <div className="flex justify-between gap-3 tabular-nums text-muted">
          <span>{human_wins} won</span>
          <span>{draws} drawn</span>
          <span>{agent_wins} lost</span>
        </div>
      </section>
      <h2 className="pt-4 text-xl font-semibold">By opponent</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.by_agent.map((a) => (
          <OpponentCard key={a.agent_id} stats={a} />
        ))}
      </div>
    </>
  );
}

function OpponentCard({ stats }: { stats: StatsByAgent }) {
  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-tile p-5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-lg font-semibold">{agentName(stats.agent_id)}</span>
        <span className="text-muted">{plural(stats.games, "game")}</span>
      </div>
      <Figure value={percent(stats.human_wins, stats.games)} label="won against it" />
      <WinBar wins={stats.human_wins} draws={stats.draws} losses={stats.agent_wins} />
      <p className="text-[15px] text-muted">
        {stats.avg_plies} moves and {stats.avg_seeds_captured} seeds captured on average
      </p>
    </div>
  );
}

function MatchStats({ stats }: { stats: Stats }) {
  const { games, draws, avg_plies } = stats.totals;
  const southWins = stats.leaderboard.reduce((sum, e) => sum + e.south_wins, 0);
  const northWins = stats.leaderboard.reduce((sum, e) => sum + e.north_wins, 0);
  return (
    <>
      <section className="flex flex-wrap gap-x-12 gap-y-5 rounded-3xl bg-tile p-6">
        <Figure value={games} label="matches" />
        <Figure value={percent(southWins, games)} label="won by the bottom row" />
        <Figure value={percent(northWins, games)} label="won by the top row" />
        <Figure value={percent(draws, games)} label="drawn" />
        <Figure value={avg_plies} label="moves a game" />
      </section>
      <h2 className="pt-4 text-xl font-semibold">Standings</h2>
      <StandingsTable rows={stats.standings} />
      <h2 className="pt-4 text-xl font-semibold">Head to head</h2>
      <Matchups entries={stats.leaderboard} />
    </>
  );
}

function Endings({ stats }: { stats: Stats }) {
  return (
    <>
      <h2 className="pt-4 text-xl font-semibold">How games end</h2>
      <ul className="flex flex-wrap gap-x-12 gap-y-5 rounded-3xl bg-tile p-6">
        {stats.by_reason.map((r) => (
          <li key={r.reason}>
            <Figure value={r.games} label={reasonLabel(r.reason)} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Recent({ stats, scope }: { stats: Stats; scope: Scope }) {
  return (
    <>
      <h2 className="pt-4 text-xl font-semibold">Recent games</h2>
      <ul className="rounded-3xl bg-tile p-3">
        {stats.recent.map((r) => (
          <li key={r.game_id}>
            <a
              href={`#/games/${r.game_id}?scope=${scope}`}
              className="flex min-h-12 items-center gap-4 rounded-2xl px-3 transition-colors hover:bg-press"
            >
              <span className="min-w-0 flex-1 truncate font-semibold">{resultLabel(r)}</span>
              <span className="hidden min-w-0 flex-1 truncate text-muted sm:block">
                {r.opponent_agent_id !== null
                  ? `${agentName(r.agent_id)} vs ${agentName(r.opponent_agent_id)}`
                  : `vs ${agentName(r.agent_id)}`}
              </span>
              <span className="tabular-nums">
                {r.south}–{r.north}
              </span>
              <span className="w-20 text-right text-[15px] text-muted">{timeAgo(r.created_at)}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

function Figure({ value, label, big }: { value: string | number; label: string; big?: boolean }) {
  return (
    <div>
      <div className={`font-display font-medium leading-none tabular-nums ${big ? "text-7xl" : "text-3xl"}`}>
        {value}
      </div>
      <div className="mt-2 text-muted">{label}</div>
    </div>
  );
}
