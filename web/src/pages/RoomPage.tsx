import { useEffect, useState } from "react";
import { Board } from "../components/Board";
import { BoardView } from "../components/BoardView";
import { Button } from "../components/Button";
import { InviteLink } from "../components/InviteLink";
import { Notice, Shell } from "../components/Shell";
import { Switch } from "../components/Switch";
import { Table } from "../components/Table";
import { Tutorial } from "../components/Tutorial";
import { useAgents } from "../hooks/useAgents";
import { useHashRoute } from "../hooks/useHashRoute";
import { useRoom } from "../hooks/useRoom";
import { OPENING_FRAME } from "../lib/games";
import { plural } from "../lib/labels";
import type { RoomState } from "../lib/protocol";

interface Props {
  code: string;
  watch: boolean;
}

export function RoomPage({ code, watch }: Props) {
  const agents = useAgents();
  const game = useRoom(code, watch, agents !== null);
  const [, navigate] = useHashRoute();
  const [showTutorial, setShowTutorial] = useState(false);
  const { room, conn } = game;

  if (conn === "gone" || room === null) {
    return (
      <Shell page="live">
        <Notice>{conn === "gone" ? "This game is over, or the link isn't right." : "Finding the game…"}</Notice>
        {conn === "gone" && (
          <div className="flex justify-center">
            <Button look="primary" onClick={() => navigate("/")}>
              Play a game
            </Button>
          </div>
        )}
      </Shell>
    );
  }

  const { state, winner } = room;
  const seated = room.you !== null;
  const online = conn === "open";
  const running = state !== null && winner === null;
  const asked = room.rematch.includes("south");
  const south = seated ? "You" : (room.agents.south ?? (room.kind === "friend" ? "Player 1" : "Player"));
  const north = room.agents.north ?? (seated ? "Friend" : "Player 2");

  return (
    <Shell page={seated ? "play" : "live"}>
      <Tutorial open={showTutorial} onClose={() => setShowTutorial(false)} />

      <Table
        north={north}
        south={south}
        stores={state?.stores ?? OPENING_FRAME.stores}
        toMove={running ? state.to_move : null}
        status={online ? statusOf(room, south, north) : "Reconnecting…"}
      >
        {state ? (
          <Board
            state={state}
            onPlay={seated ? game.play : undefined}
            disabled={!running || !online || state.to_move !== "south"}
            pace={room.kind === "match" ? "match" : "human"}
            source={{ stateSeq: game.stateSeq, drainStates: game.drainStates }}
          />
        ) : (
          <BoardView frame={OPENING_FRAME} />
        )}
      </Table>

      {seated && game.claimAt !== null && (
        <Claim
          key={game.claimAt}
          at={game.claimAt}
          friendHere={room.here.north}
          disabled={!online}
          onClaim={game.claim}
        />
      )}

      {state && winner && (
        <div className="flex flex-col items-center gap-3">
          {seated && !asked && room.rematch.includes("north") && (
            <p className="text-muted">Your friend wants to play again.</p>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            {seated && (
              <Button look="primary" disabled={!online || asked} onClick={game.rematch}>
                {asked ? "Waiting for your friend" : "Play again"}
              </Button>
            )}
            <Button onClick={() => navigate(`/games/${state.game_id}?scope=all`)}>Watch replay</Button>
          </div>
        </div>
      )}

      {room.watchers > 0 && <p className="text-center text-muted">{watchingText(room)}</p>}

      {room.kind === "friend" && (
        <section className="grid gap-x-12 gap-y-6 rounded-3xl bg-tile p-5 sm:p-6 md:grid-cols-2">
          <div className="flex flex-col items-start gap-4">
            <div>
              <h2 className="text-lg font-semibold">{seated && !state ? "Invite a friend" : "Bring people in"}</h2>
              <p className="mt-1 leading-relaxed text-muted">
                {seated && !state
                  ? "The first person to open your link plays you. Anyone after that watches. You go first."
                  : "Anyone who opens the link can watch."}
              </p>
            </div>
            <InviteLink code={code} look={state ? "soft" : "primary"}>
              {seated && !state ? "Send the link" : "Copy the link"}
            </InviteLink>
          </div>
          <div className="flex flex-col justify-between gap-4">
            {seated && (
              <Switch
                label="Let anyone watch"
                about="Lists this game under Live."
                checked={room.public}
                onChange={game.setPublic}
              />
            )}
            <div className="-mx-4 flex flex-wrap md:justify-end">
              <Button look="quiet" onClick={() => setShowTutorial(true)}>
                How to play
              </Button>
              {seated && running && (
                <Button look="quiet" disabled={!online} onClick={game.resign}>
                  Resign
                </Button>
              )}
            </div>
          </div>
        </section>
      )}
    </Shell>
  );
}

function statusOf({ you, kind, state, winner, reason, here }: RoomState, south: string, north: string): string {
  const seated = you !== null;
  if (!state) return seated ? "Waiting for your friend" : "Waiting for a second player";
  if (winner === "draw") return "It's a draw";
  if (winner && !seated) return `${winner === "south" ? south : north} won`;
  if (winner === "south") {
    if (reason === "claimed") return "You won, your friend left";
    return reason === "resign" ? "You won, your friend resigned" : "You won";
  }
  if (winner === "north") return reason === "claimed" ? "You lost, you were away" : "You lost";
  if (kind === "match") return `Move ${state.ply + 1}`;
  if (!seated) return `${state.to_move === "south" ? south : north} to move`;
  if (!here.north) return "Your friend dropped out";
  return state.to_move === "south" ? "Your move" : "Friend's move";
}

function watchingText({ you, watchers }: RoomState): string {
  if (you !== null) return `${watchers} watching`;
  return watchers === 1 ? "You're the only one watching" : `You and ${plural(watchers - 1, "other")} are watching`;
}

interface ClaimProps {
  at: number;
  friendHere: boolean;
  disabled: boolean;
  onClaim: () => void;
}

/** Offered when the other player has gone or stopped moving. The server decides when it's allowed. */
function Claim({ at, friendHere, disabled, onClaim }: ClaimProps) {
  const [now, setNow] = useState(Date.now);
  const seconds = Math.ceil((at - now) / 1000);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setNow(Date.now()), 500);
    return () => window.clearTimeout(timer);
  }, [seconds, now]);

  // Someone thinking over their move shouldn't be hurried by a countdown.
  if (friendHere && seconds > 0) return null;
  return (
    <div className="flex justify-center text-center">
      {seconds > 0 ? (
        <p className="tabular-nums text-muted">They can come back. You can claim the win in {seconds}s.</p>
      ) : (
        <Button disabled={disabled} onClick={onClaim}>
          Claim the win
        </Button>
      )}
    </div>
  );
}
