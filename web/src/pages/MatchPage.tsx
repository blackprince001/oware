import { useState } from "react";
import { AgentSelect } from "../components/AgentSelect";
import { Board } from "../components/Board";
import { BoardView } from "../components/BoardView";
import { Button } from "../components/Button";
import { Segmented } from "../components/Segmented";
import { Shell } from "../components/Shell";
import { Table } from "../components/Table";
import { useAgents } from "../hooks/useAgents";
import { useGame } from "../hooks/useGame";
import { useHashRoute } from "../hooks/useHashRoute";
import { OPENING_FRAME } from "../lib/games";
import { reasonLabel } from "../lib/labels";

const SPEEDS = [
  { label: "1×", value: 1200 },
  { label: "1.5×", value: 800 },
  { label: "2×", value: 500 },
  { label: "4×", value: 250 },
  { label: "Max", value: 0 },
];

export function MatchPage() {
  const loaded = useAgents();
  const agents = loaded ?? [];
  const game = useGame(loaded !== null);
  const [, navigate] = useHashRoute();
  const [pickedSouth, setSouth] = useState<string | null>(null);
  const [pickedNorth, setNorth] = useState<string | null>(null);
  const [speedMs, setSpeedMs] = useState(800);

  const south = pickedSouth ?? agents[0]?.id ?? "";
  const north = pickedNorth ?? (agents[1] ?? agents[0])?.id ?? "";
  const nameOf = (id: string) => agents.find((a) => a.id === id)?.name ?? "";

  const { state, result } = game;
  const playing = state !== null && result === null;
  const southName = (state && game.agent?.name) ?? nameOf(south);
  const northName = (state && game.northAgent?.name) ?? nameOf(north);

  const status = () => {
    if (game.conn === "closed") return <span className="text-bad">Lost the game server. Reload to try again.</span>;
    if (game.error) return <span className="text-bad">{game.error}</span>;
    if (!state) return "Pick two agents";
    if (result?.winner === "draw") return "It's a draw";
    if (result) return `${result.winner === "south" ? southName : northName} wins`;
    return `Move ${state.ply + 1}`;
  };

  return (
    <Shell page="match">
      <Table
        north={northName}
        south={southName}
        stores={state?.stores ?? OPENING_FRAME.stores}
        toMove={playing ? state.to_move : null}
        status={status()}
      >
        {state ? (
          <Board
            state={state}
            disabled
            pace="match"
            source={{ stateSeq: game.stateSeq, drainStates: game.drainStates }}
          />
        ) : (
          <BoardView frame={OPENING_FRAME} />
        )}
      </Table>

      <section className="flex flex-col gap-5 rounded-3xl bg-tile p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <AgentSelect label="Top row" agents={agents} value={north} onChange={setNorth} disabled={playing} />
          <AgentSelect label="Bottom row" agents={agents} value={south} onChange={setSouth} disabled={playing} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            look="primary"
            disabled={!south || !north || game.conn !== "open"}
            onClick={() => game.newMatch(south, north, speedMs)}
          >
            {playing ? "Restart match" : result ? "Play again" : "Start match"}
          </Button>
          {state && result && (
            <Button onClick={() => navigate(`/games/${state.game_id}?scope=all`)}>Watch replay</Button>
          )}
          <div className="flex items-center gap-3 sm:ml-auto">
            <span className="text-sm text-muted">Speed</span>
            <Segmented label="Match speed" options={SPEEDS} value={speedMs} onChange={setSpeedMs} />
          </div>
        </div>
        {result && <p className="text-muted">{reasonLabel(result.reason)}</p>}
      </section>
    </Shell>
  );
}
