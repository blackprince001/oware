import type { EndReason } from "./protocol";

const AGENT_NAMES: Record<string, string> = {
  random: "Random",
  minimax_d2: "Minimax d2",
  minimax_d4: "Minimax d4",
  minimax_d6: "Minimax d6",
  dqn: "DQN",
  ppo: "PPO",
  az: "AlphaZero",
  friend: "Friend",
};

export function agentName(id: string): string {
  return AGENT_NAMES[id] ?? id;
}

const REASONS: Record<EndReason, string> = {
  majority: "Reached 25 seeds",
  must_feed: "No move could feed",
  no_progress: "100 plies, no capture",
  resign: "Resigned",
  disconnect: "Left the game",
  claimed: "Win claimed",
};

export function reasonLabel(reason: string): string {
  return REASONS[reason as EndReason] ?? reason;
}

export function percent(part: number, whole: number): string {
  return whole === 0 ? "–" : `${Math.round((part / whole) * 100)}%`;
}

export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export function timeAgo(ms: number | null): string {
  if (!ms) return "–";
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

interface Played {
  agent_id: string;
  opponent_agent_id: string | null;
  viewer?: "south" | "north" | null;
}

export function playerNames({ agent_id, opponent_agent_id, viewer }: Played): { south: string; north: string } {
  if (opponent_agent_id !== null) return { south: agentName(agent_id), north: agentName(opponent_agent_id) };
  if (agent_id === "friend" && !viewer) return { south: "Player 1", north: "Player 2" };
  return { south: "You", north: agentName(agent_id) };
}

export function resultLabel(game: Played & { winner: "south" | "north" | "draw" | null; reason: string }): string {
  if (game.winner === null) return reasonLabel(game.reason);
  if (game.winner === "draw") return "Draw";
  const names = playerNames(game);
  if (names.south === "You") return game.winner === "south" ? "You won" : "You lost";
  return `${names[game.winner]} won`;
}
