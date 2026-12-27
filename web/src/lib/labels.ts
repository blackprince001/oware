import type { EndReason } from "./protocol";

const AGENT_NAMES: Record<string, string> = {
  random: "Random",
  minimax_d2: "Minimax d2",
  minimax_d4: "Minimax d4",
  minimax_d6: "Minimax d6",
  dqn: "DQN",
  ppo: "PPO",
  az: "AlphaZero",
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

export function resultLabel(game: {
  winner: "south" | "north" | "draw" | null;
  reason: string;
  agent_id: string;
  opponent_agent_id: string | null;
}): string {
  if (game.winner === null) return reasonLabel(game.reason);
  if (game.winner === "draw") return "Draw";
  if (game.opponent_agent_id !== null) {
    return `${agentName(game.winner === "south" ? game.agent_id : game.opponent_agent_id)} won`;
  }
  return game.winner === "south" ? "You won" : "You lost";
}
