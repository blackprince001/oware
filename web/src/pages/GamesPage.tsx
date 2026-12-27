import { useEffect, useMemo, useState } from "react";
import { BoardView } from "../components/BoardView";
import { Button } from "../components/Button";
import { KindToggle, ScopeToggle } from "../components/Filters";
import { Select } from "../components/Select";
import { Notice, Shell } from "../components/Shell";
import { useHashRoute } from "../hooks/useHashRoute";
import { fetchGames, type GameListEntry, type Kind, type Scope } from "../lib/games";
import { agentName, plural, reasonLabel, resultLabel, timeAgo } from "../lib/labels";

interface Props {
  scope: Scope;
  kind: Kind;
}

const ANY = "any";
const NO_FILTERS = { winner: ANY, agent: ANY, reason: ANY };
const PAGE_SIZE = 24;

const OUTCOMES = [
  { value: ANY, label: "Any result" },
  { value: "south", label: "Won" },
  { value: "north", label: "Lost" },
  { value: "draw", label: "Draw" },
];

export function GamesPage({ scope, kind }: Props) {
  const [, navigate] = useHashRoute();
  const [games, setGames] = useState<GameListEntry[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(NO_FILTERS);

  useEffect(() => {
    setFilters(NO_FILTERS);
    setPage(1);
  }, [scope, kind]);

  useEffect(() => {
    let stale = false;
    setGames(null);
    fetchGames(scope, kind, page).then((res) => {
      if (stale) return;
      setGames(res.items);
      setTotal(res.total);
    });
    return () => {
      stale = true;
    };
  }, [scope, kind, page]);

  const agentOptions = useMemo(
    () => [
      { value: ANY, label: "Any opponent" },
      ...unique(games, (g) => g.agent_id).map((id) => ({ value: id, label: agentName(id) })),
    ],
    [games],
  );
  const reasonOptions = useMemo(
    () => [
      { value: ANY, label: "Any ending" },
      ...unique(games, (g) => g.reason).map((r) => ({ value: r, label: reasonLabel(r) })),
    ],
    [games],
  );

  const shown = (games ?? []).filter(
    (g) =>
      (filters.agent === ANY || g.agent_id === filters.agent) &&
      (filters.reason === ANY || g.reason === filters.reason) &&
      (filters.winner === ANY || g.winner === filters.winner),
  );
  const filtering = Object.values(filters).some((f) => f !== ANY);
  const pages = Math.ceil(total / PAGE_SIZE);

  return (
    <Shell page="games" title="History">
      <div className="flex flex-wrap items-center gap-3">
        <ScopeToggle scope={scope} onChange={(s) => navigate(`/games?scope=${s}&kind=${kind}`)} />
        <KindToggle
          kind={kind}
          kinds={["all", "human", "match"]}
          onChange={(k) => navigate(`/games?scope=${scope}&kind=${k}`)}
        />
        <span className="text-muted sm:ml-auto">
          {games && (filtering ? `${shown.length} of ${games.length} on this page` : plural(total, "game"))}
        </span>
      </div>

      {games !== null && games.length > 0 && (
        <div className="flex flex-wrap items-end gap-3 rounded-3xl bg-tile p-4 sm:p-5">
          <Select
            label="Result"
            options={OUTCOMES}
            value={filters.winner}
            onChange={(winner) => setFilters({ ...filters, winner })}
            className="w-full sm:w-44"
          />
          <Select
            label="Opponent"
            options={agentOptions}
            value={filters.agent}
            onChange={(agent) => setFilters({ ...filters, agent })}
            className="w-full sm:w-48"
          />
          <Select
            label="How it ended"
            options={reasonOptions}
            value={filters.reason}
            onChange={(reason) => setFilters({ ...filters, reason })}
            className="w-full sm:w-60"
          />
          {filtering && (
            <Button look="quiet" onClick={() => setFilters(NO_FILTERS)}>
              Clear
            </Button>
          )}
        </div>
      )}

      {games === null && <Notice>Loading…</Notice>}
      {games?.length === 0 && (
        <Notice>
          {scope === "mine" ? "Finish a game and it will show up here." : "Nobody has finished a game yet."}
        </Notice>
      )}
      {games !== null && games.length > 0 && shown.length === 0 && <Notice>No games match those filters.</Notice>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((g) => (
          <GameCard key={g.game_id} game={g} href={`#/games/${g.game_id}?scope=${scope}`} />
        ))}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-4 pt-2">
          <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Newer
          </Button>
          <span className="tabular-nums text-muted">
            {page} of {pages}
          </span>
          <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Older
          </Button>
        </div>
      )}
    </Shell>
  );
}

function GameCard({ game, href }: { game: GameListEntry; href: string }) {
  return (
    <a
      href={href}
      className="flex flex-col gap-4 rounded-3xl bg-tile p-5 transition-[background-color,transform] duration-150 hover:bg-press active:scale-[0.99]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-lg font-semibold">{resultLabel(game)}</div>
          <div className="truncate text-muted">
            {game.opponent_agent_id !== null
              ? `${agentName(game.agent_id)} vs ${agentName(game.opponent_agent_id)}`
              : `vs ${agentName(game.agent_id)}`}
          </div>
        </div>
        <span className="shrink-0 font-display text-2xl font-medium tabular-nums">
          {game.final_stores.south}–{game.final_stores.north}
        </span>
      </div>
      <BoardView thumbnail frame={{ pits: game.final_pits, stores: game.final_stores }} />
      <div className="flex justify-between gap-3 text-[15px] text-muted">
        <span className="truncate">{reasonLabel(game.reason)}</span>
        <span className="shrink-0">{timeAgo(game.ended_at)}</span>
      </div>
    </a>
  );
}

function unique(games: GameListEntry[] | null, pick: (g: GameListEntry) => string): string[] {
  return Array.from(new Set((games ?? []).map(pick))).sort();
}
