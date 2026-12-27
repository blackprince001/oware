import { useEffect, useState } from "react";
import { Notice, Shell } from "../components/Shell";
import { Matchups, StandingsTable } from "../components/Standings";
import { fetchStats, type Stats } from "../lib/games";
import { percent } from "../lib/labels";

export function LeaderboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetchStats("all", "match").then(setStats);
  }, []);

  if (stats === null || stats.totals.games === 0) {
    return (
      <Shell page="leaderboard" title="Leaderboard">
        <Notice>
          {stats === null ? (
            "Loading…"
          ) : (
            <>
              No AI vs AI matches yet.{" "}
              <a href="#/match" className="font-semibold text-ink underline underline-offset-4">
                Run one
              </a>
            </>
          )}
        </Notice>
      </Shell>
    );
  }

  const { games, avg_plies, draws } = stats.totals;
  return (
    <Shell page="leaderboard" title="Leaderboard">
      <p className="-mt-4 text-lg text-muted">
        {games} matches, {avg_plies} moves on average, {percent(draws, games)} drawn
      </p>
      <StandingsTable rows={stats.standings} />
      <h2 className="pt-4 text-xl font-semibold">Head to head</h2>
      <Matchups entries={stats.leaderboard} />
    </Shell>
  );
}
