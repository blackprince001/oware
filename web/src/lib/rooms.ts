import { apiUrl } from "./api";
import type { GameState, RoomState } from "./protocol";
import { otherSide, turnPits, turnSides, turnWinner } from "./turn";

export async function openRoom(): Promise<{ code: string }> {
  const r = await fetch(apiUrl("/rooms"), { method: "POST", credentials: "include" });
  if (!r.ok) throw new Error(`Couldn't open a game (${r.status})`);
  return r.json();
}

export async function fetchRooms(): Promise<RoomState[]> {
  const r = await fetch(apiUrl("/rooms"));
  if (!r.ok) throw new Error(`Couldn't load the games (${r.status})`);
  return (await r.json()).items;
}

/** The room as its own player sees it. South is you if you're playing, whichever seat you hold. */
export function fromMySide(room: RoomState): RoomState {
  if (room.you !== "north") return room;
  return {
    ...room,
    agents: turnSides(room.agents),
    here: turnSides(room.here),
    winner: turnWinner(room.winner),
    rematch: room.rematch.map(otherSide),
    state: room.state && turnState(room.state),
  };
}

// Legal moves are numbered from the mover's own side, so they stay as they are.
function turnState(state: GameState): GameState {
  return {
    ...state,
    pits: turnPits(state.pits),
    stores: turnSides(state.stores),
    to_move: otherSide(state.to_move),
    last_move: state.last_move && { ...state.last_move, by: otherSide(state.last_move.by) },
  };
}
