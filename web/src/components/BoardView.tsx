import type { KeyboardEvent } from "react";
import { humanPit } from "../lib/pit";
import type { Side, Stores } from "../lib/protocol";
import { Dots, PitSeeds, StoreSeeds } from "./Seeds";

export interface BoardFrame {
  pits: number[];
  stores: Stores;
  last_move?: { by: Side; pit: number } | null;
}

export type PitMark = "active" | "legal" | "illegal" | "hint";

interface Props {
  frame: BoardFrame;
  legalMoves?: number[];
  onPlay?: (pit: number) => void;
  disabled?: boolean;
  flyingPit?: number | null;
  flyingTo?: "store-south" | "store-north" | null;
  /** Keyed by board index, 0–11. */
  marks?: Partial<Record<number, PitMark>>;
  /** A still picture for cards, without counts. */
  thumbnail?: boolean;
}

const PIT_R = 52;
const PIT_GAP = 16;
const EDGE = 3;
const WIDTH = 12 * PIT_R + 5 * PIT_GAP + 2 * EDGE;

const STORE_W = 356;
const STORE_H = 112;
const TOP_Y = EDGE + STORE_H + 44 + PIT_R;
const BOTTOM_Y = TOP_Y + 2 * PIT_R + 22;
const HEIGHT = BOTTOM_Y + PIT_R + 44 + STORE_H + EDGE;

const TOP_ROW = [11, 10, 9, 8, 7, 6];
const BOTTOM_ROW = [0, 1, 2, 3, 4, 5];

// A half-moon with softened corners, flat side on y = 0 and bulging upwards.
const HALF_MOON = `M ${-STORE_W / 2 + 14} 0 H ${STORE_W / 2 - 14} q 14 0 14 -14 C ${STORE_W / 2} ${-STORE_H - 34}, ${-STORE_W / 2} ${-STORE_H - 34}, ${-STORE_W / 2} -14 q 0 14 14 14 Z`;

function centreOf(index: number) {
  const top = index >= 6;
  const column = top ? TOP_ROW.indexOf(index) : index;
  return { x: EDGE + PIT_R + column * (2 * PIT_R + PIT_GAP), y: top ? TOP_Y : BOTTOM_Y };
}

export function BoardView({
  frame,
  legalMoves = [],
  onPlay,
  disabled,
  flyingPit = null,
  flyingTo,
  marks = {},
  thumbnail = false,
}: Props) {
  const hand =
    flyingTo === "store-south"
      ? { x: WIDTH / 2, y: HEIGHT - STORE_H / 2 }
      : flyingTo === "store-north"
        ? { x: WIDTH / 2, y: STORE_H / 2 }
        : flyingPit !== null
          ? centreOf(flyingPit)
          : null;

  const last = frame.last_move;
  const lastIndex = last ? (last.by === "south" ? last.pit : 6 + last.pit) : null;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="board block h-auto w-full select-none overflow-visible"
      role={thumbnail ? undefined : "group"}
      aria-label={thumbnail ? undefined : "Oware board"}
      aria-hidden={thumbnail || undefined}
    >
      <g className="north" transform={`translate(${WIDTH / 2} ${EDGE})`}>
        <path d={HALF_MOON} transform="scale(1 -1)" className="store" />
        <g transform="translate(0 20) scale(1 -1)">
          <StoreSeeds count={frame.stores.north} />
        </g>
      </g>
      <g className="south" transform={`translate(${WIDTH / 2} ${HEIGHT - EDGE})`}>
        <path d={HALF_MOON} className="store" />
        <g transform="translate(0 -20)">
          <StoreSeeds count={frame.stores.south} />
        </g>
      </g>

      {[...TOP_ROW, ...BOTTOM_ROW].map((index) => {
        const { x, y } = centreOf(index);
        const top = index >= 6;
        const count = frame.pits[index];
        const playable = onPlay !== undefined && !disabled && !top && legalMoves.includes(index);
        const mark = marks[index] ?? (playable ? "legal" : index === lastIndex ? "active" : "");
        return (
          <g key={index} className={top ? "north" : "south"} transform={`translate(${x} ${y})`}>
            <g
              className={`pit ${mark} ${playable ? "playable" : ""}`}
              {...(playable && {
                role: "button",
                tabIndex: 0,
                "aria-label": `Pit ${humanPit(index)}, ${count} ${count === 1 ? "seed" : "seeds"}`,
                onClick: () => onPlay(index),
                onKeyDown: (e: KeyboardEvent) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  onPlay(index);
                },
              })}
            >
              <circle r={PIT_R} className="hollow" />
              <PitSeeds count={count} />
            </g>
            {!thumbnail && (
              <text y={top ? -PIT_R - 20 : PIT_R + 21} className="count font-display">
                {count}
              </text>
            )}
          </g>
        );
      })}

      {hand && (
        <g className="hand" style={{ transform: `translate(${hand.x}px, ${hand.y}px) scale(1.5)` }}>
          <Dots points={[[0, 0]]} />
        </g>
      )}
    </svg>
  );
}
