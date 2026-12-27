import type { Side } from "./protocol";

/** For showing a game from the top row's side, so whoever is looking always has the bottom row. */

export function otherSide(side: Side): Side {
  return side === "south" ? "north" : "south";
}

export function turnWinner(winner: Side | "draw" | null): Side | "draw" | null {
  return winner === null || winner === "draw" ? winner : otherSide(winner);
}

export function turnPits(pits: number[]): number[] {
  return [...pits.slice(6), ...pits.slice(0, 6)];
}

export function turnSides<T>({ south, north }: Record<Side, T>): Record<Side, T> {
  return { south: north, north: south };
}
