import { useEffect, useState } from "react";
import { AgentInsight } from "../components/AgentInsight";
import { AgentSelect } from "../components/AgentSelect";
import { Board } from "../components/Board";
import { BoardView } from "../components/BoardView";
import { Button } from "../components/Button";
import { MoveHistory } from "../components/MoveHistory";
import { PlayFriend } from "../components/PlayFriend";
import { Shell } from "../components/Shell";
import { Table } from "../components/Table";
import { Tutorial } from "../components/Tutorial";
import { useAgents } from "../hooks/useAgents";
import { useGame } from "../hooks/useGame";
import { useHashRoute } from "../hooks/useHashRoute";
import { OPENING_FRAME } from "../lib/games";
import { hasSeenTutorial, markTutorialSeen } from "../lib/tutorial";

const DEFAULT_AGENT = "minimax_d4";

export function PlayPage() {
  const loaded = useAgents();
  const agents = loaded ?? [];
  const game = useGame(loaded !== null);
  const [, navigate] = useHashRoute();
  const [picked, setPicked] = useState(DEFAULT_AGENT);
  const [showTutorial, setShowTutorial] = useState(() => !hasSeenTutorial());

  const opponent = agents.find((a) => a.id === picked) ?? agents[0];

  // Once the user finishes a game, the tutorial has served its purpose.
  useEffect(() => {
    if (game.result) markTutorialSeen();
  }, [game.result]);

  const closeTutorial = () => {
    markTutorialSeen();
    setShowTutorial(false);
  };

  const { state, result } = game;
  const playing = state !== null && result === null;
  const myTurn = playing && state.to_move === "south" && !game.thinking;
  const opponentName = (state && game.agent?.name) ?? opponent?.name ?? "Opponent";
  const history = result?.history ?? [];

  const status = () => {
    if (game.conn === "closed") return <span className="text-bad">Lost the game server. Reload to try again.</span>;
    if (game.error) return <span className="text-bad">{game.error}</span>;
    if (result) return { south: "You win", north: `${opponentName} wins`, draw: "It's a draw" }[result.winner];
    if (!state) return "Pick an opponent to begin";
    return myTurn ? "Your move" : `${opponentName} is thinking…`;
  };

  return (
    <Shell page="play">
      <Tutorial open={showTutorial} onClose={closeTutorial} />

      <Table
        north={opponentName}
        south="You"
        stores={state?.stores ?? OPENING_FRAME.stores}
        toMove={playing ? state.to_move : null}
        status={status()}
      >
        {state ? (
          <Board
            state={state}
            onPlay={game.sendMove}
            disabled={!myTurn}
            source={{ stateSeq: game.stateSeq, drainStates: game.drainStates }}
          />
        ) : (
          <BoardView frame={OPENING_FRAME} />
        )}
      </Table>

      <section className="flex flex-wrap items-end gap-3 rounded-3xl bg-tile p-4 sm:p-5">
        <AgentSelect
          label="Opponent"
          agents={agents}
          value={opponent?.id ?? ""}
          onChange={setPicked}
          className="w-full sm:w-72"
        />
        <Button
          look="primary"
          disabled={!opponent || game.conn !== "open"}
          onClick={() => opponent && game.newGame(opponent.id, "south")}
          className="flex-1 sm:flex-none"
        >
          {state ? "New game" : "Start game"}
        </Button>
        {playing && <Button onClick={game.resign}>Resign</Button>}
        {state && result && (
          <Button onClick={() => navigate(`/games/${state.game_id}?scope=all`)}>Watch replay</Button>
        )}
        {!playing && <PlayFriend />}
        <Button look="quiet" onClick={() => setShowTutorial(true)} className="sm:ml-auto">
          How to play
        </Button>
      </section>

      {game.lastAgentMove && !result && <AgentInsight move={game.lastAgentMove} agentName={opponentName} />}
      {history.length > 0 && (
        <MoveHistory history={history} agentName={opponentName} analysing={game.analysing} />
      )}
    </Shell>
  );
}
