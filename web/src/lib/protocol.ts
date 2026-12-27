export type Side = "south" | "north";

export type EndReason = "majority" | "must_feed" | "no_progress" | "resign" | "disconnect" | "claimed";

export interface Stores {
  south: number;
  north: number;
}

export interface LastMove {
  by: Side;
  pit: number;
  captured: number;
}

export interface GameState {
  type: "state";
  game_id: string;
  pits: number[];
  stores: Stores;
  to_move: Side;
  ply: number;
  legal_moves: number[];
  last_move: LastMove | null;
}

export interface AgentBrief {
  id: string;
  name: string;
}

export interface GameStarted {
  type: "game_started";
  game_id: string;
  agent: AgentBrief;
  state: GameState;
  north_agent?: AgentBrief | null;
}

export interface AgentThinking {
  type: "agent_thinking";
  game_id: string;
  since: number;
}

export interface AgentMoveMsg {
  type: "agent_move";
  game_id: string;
  pit: number;
  thought_ms: number;
  extras: Record<string, unknown>;
}

export interface MoveEntry {
  ply: number;
  by: Side;
  pit: number;
  captured: number;
  az_hint?: number;
}

export interface GameOver {
  type: "game_over";
  game_id: string;
  winner: Side | "draw";
  reason: EndReason;
  final_stores: Stores;
  history: MoveEntry[];
}

export interface ErrorMsg {
  type: "error";
  code: string;
  message: string;
}

export interface GameAnalysis {
  type: "game_analysis";
  game_id: string;
  history: MoveEntry[];
}

export type ServerMessage =
  | GameStarted
  | GameState
  | AgentThinking
  | AgentMoveMsg
  | GameOver
  | GameAnalysis
  | ErrorMsg
  | { type: "pong"; t: number };

/** A game more than one browser can see. */
export interface RoomState {
  type: "room";
  code: string;
  kind: "friend" | "human" | "match";
  public: boolean;
  agents: Record<Side, string | null>;
  /** Your seat, or null when you're watching. */
  you: Side | null;
  /** Null until both seats are taken. */
  state: GameState | null;
  here: Record<Side, boolean>;
  watchers: number;
  winner: Side | "draw" | null;
  reason: EndReason | null;
  claim_ms: number | null;
  rematch: Side[];
}

export interface RoomGone {
  type: "gone";
}

export interface AgentEntry {
  id: string;
  name: string;
  family: string;
  description: string;
  est_elo: number | null;
}
