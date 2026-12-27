import { useEffect, useRef, useState } from "react";
import { BoardView } from "../components/BoardView";
import { IconButton } from "../components/Button";
import { Segmented } from "../components/Segmented";
import { Notice, Shell } from "../components/Shell";
import { Slider } from "../components/Slider";
import { Table } from "../components/Table";
import { useReplay } from "../hooks/useReplay";
import { useReplayAnimation } from "../hooks/useReplayAnimation";
import { fetchGame, type GameDetail, type GameMove, type Scope } from "../lib/games";
import { agentName, reasonLabel, resultLabel } from "../lib/labels";
import { humanPit } from "../lib/pit";

interface Props {
  gameId: string;
  scope: Scope;
}

const SPEEDS = [
  { label: "1×", value: 1200 },
  { label: "1.5×", value: 800 },
  { label: "2×", value: 500 },
  { label: "4×", value: 250 },
];

export function ReplayPage({ gameId, scope }: Props) {
  const [game, setGame] = useState<GameDetail | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    fetchGame(gameId, scope).then((g) => {
      if (g === null) setMissing(true);
      else setGame(g);
    });
  }, [gameId, scope]);

  // animating state needs to gate autoplay → declared before useReplay
  // but useReplayAnimation needs frames → so we accept the dance: animating is
  // false on initial render, then the useEffect inside replay-animation flips it.
  const [animating, setAnimating] = useState(false);
  const replay = useReplay(game, 800, animating, true);
  const anim = useReplayAnimation(replay.frames, replay.ply, replay.speedMs);

  useEffect(() => {
    setAnimating(anim.animating);
  }, [anim.animating]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      // The slider moves itself with the same keys, and space presses a focused button.
      if (target.closest("input, [role=combobox], [role=listbox]")) return;
      if (e.key === " " && target.closest("button, a")) return;
      if (e.key === "ArrowLeft") replay.stepBack();
      else if (e.key === "ArrowRight") replay.stepForward();
      else if (e.key === " ") {
        e.preventDefault();
        replay.togglePlay();
      } else if (e.key === "Home") replay.toStart();
      else if (e.key === "End") replay.toEnd();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [replay]);

  if (game === null) {
    return (
      <Shell page="games">
        <Notice>
          {missing ? (
            <>
              Couldn't find that game.{" "}
              <a href={`#/games?scope=${scope}`} className="font-semibold text-ink underline underline-offset-4">
                Back to history
              </a>
            </>
          ) : (
            "Loading…"
          )}
        </Notice>
      </Shell>
    );
  }

  const isMatch = game.opponent_agent_id !== null;
  const south = isMatch ? agentName(game.agent_id) : "You";
  const north = agentName(game.opponent_agent_id ?? game.agent_id);

  const current: GameMove | undefined = game.moves[replay.ply - 1];
  // At ply N the hint is what AlphaZero would do for move N+1.
  const upcoming: GameMove | undefined = game.moves[replay.ply];
  const hint = upcoming?.side === "south" ? upcoming.az_hint : null;

  return (
    <Shell page="games">
      <Table
        north={north}
        south={south}
        stores={anim.displayed.stores}
        toMove={replay.ply < replay.total ? anim.displayed.to_move : null}
        status={resultLabel(game)}
      >
        <BoardView
          frame={anim.displayed}
          flyingPit={anim.flyingPit}
          flyingTo={anim.flyingTo}
          marks={hint !== null && !anim.animating ? { [hint]: "hint" } : {}}
        />
      </Table>

      <section className="flex flex-col gap-2 rounded-3xl bg-tile p-4 sm:p-5">
        <div className="flex min-h-6 flex-wrap justify-between gap-x-6 gap-y-1">
          <span className="font-semibold">
            {current
              ? `${current.side === "south" ? south : north} played pit ${humanPit(current.action)}${
                  current.captured ? ` and took ${current.captured}` : ""
                }`
              : "Start of the game"}
          </span>
          <span className="text-muted">{verdict(current)}</span>
        </div>
        <Slider
          label="Position in the game"
          max={replay.total}
          value={replay.ply}
          onChange={replay.setPly}
          valueText={`Move ${replay.ply} of ${replay.total}`}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center">
            <IconButton icon="start" label="Go to start" onClick={replay.toStart} />
            <IconButton icon="back" label="Step back" onClick={replay.stepBack} />
            <IconButton
              icon={replay.playing ? "pause" : "play"}
              label={replay.playing ? "Pause" : "Play"}
              look="primary"
              onClick={replay.togglePlay}
            />
            <IconButton icon="forward" label="Step forward" onClick={replay.stepForward} />
            <IconButton icon="end" label="Go to end" onClick={replay.toEnd} />
          </div>
          <span className="tabular-nums text-muted">
            {replay.ply} of {replay.total}
          </span>
          <Segmented label="Replay speed" options={SPEEDS} value={replay.speedMs} onChange={replay.setSpeed} />
        </div>
      </section>

      <section className="rounded-3xl bg-tile p-4 sm:p-5">
        <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 px-2 pb-3">
          <h2 className="text-lg font-semibold">Moves</h2>
          <span className="text-muted">{reasonLabel(game.reason)}</span>
        </div>
        <MoveList moves={game.moves} ply={replay.ply} onPick={replay.setPly} south={south} north={north} />
      </section>
    </Shell>
  );
}

function verdict(move: GameMove | undefined): string {
  if (!move || move.side !== "south" || move.az_hint === null) return "";
  return move.az_hint === move.action
    ? "AlphaZero agrees"
    : `AlphaZero would have played pit ${humanPit(move.az_hint)}`;
}

function MoveList({
  moves,
  ply,
  onPick,
  south,
  north,
}: {
  moves: GameMove[];
  ply: number;
  onPick: (ply: number) => void;
  south: string;
  north: string;
}) {
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>("[aria-current]");
    if (list && row) list.scrollTop = row.offsetTop - list.clientHeight / 2;
  }, [ply]);

  return (
    <ol ref={listRef} className="relative grid max-h-80 gap-x-6 overflow-y-auto sm:grid-cols-2">
      {moves.map((m, i) => {
        const active = ply === i + 1;
        const differs = m.side === "south" && m.az_hint !== null && m.az_hint !== m.action;
        return (
          <li key={m.ply}>
            <button
              type="button"
              aria-current={active ? "step" : undefined}
              onClick={() => onPick(i + 1)}
              className={`flex min-h-10 w-full items-center gap-3 rounded-xl px-2 text-left tabular-nums transition-colors ${
                active ? "bg-raised font-semibold shadow-raised" : "hover:bg-press"
              }`}
            >
              <span className="w-7 text-sm text-muted">{i + 1}</span>
              <span className={m.side === "south" ? "" : "text-muted"}>
                {m.side === "south" ? south : north}, pit {humanPit(m.action)}
              </span>
              {m.captured > 0 && <span className="font-semibold text-you">+{m.captured}</span>}
              {differs && (
                <span className="ml-auto text-sm font-medium text-muted">AlphaZero: {humanPit(m.az_hint)}</span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
