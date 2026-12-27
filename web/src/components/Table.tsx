import type { ReactNode } from "react";
import type { Side, Stores } from "../lib/protocol";
import { RollingNumber } from "./RollingNumber";

interface Props {
  north: string;
  south: string;
  stores: Stores;
  toMove?: Side | null;
  status: ReactNode;
  /** The board. */
  children: ReactNode;
}

/** Seats each player in the empty corner beside their own store. */
export function Table({ north, south, stores, toMove, status, children }: Props) {
  return (
    <div className="mx-auto w-full max-w-[680px]">
      <div className="relative">
        <Player name={north} seeds={stores.north} active={toMove === "north"} className="top-0" />
        {children}
        <Player name={south} seeds={stores.south} active={toMove === "south"} className="bottom-0 flex-col-reverse" />
      </div>
      <p aria-live="polite" className="mt-5 min-h-7 text-center text-xl font-semibold">
        {status}
      </p>
    </div>
  );
}

function Player({
  name,
  seeds,
  active,
  className,
}: {
  name: string;
  seeds: number;
  active: boolean;
  className: string;
}) {
  return (
    <div className={`absolute left-0 flex w-[24%] flex-col gap-1.5 ${className}`}>
      <span
        className={`text-[15px] font-semibold leading-tight transition-colors sm:text-lg ${active ? "text-ink" : "text-muted"}`}
      >
        {name}
      </span>
      <span className="font-display text-4xl font-medium sm:text-6xl">
        <RollingNumber value={seeds} />
      </span>
    </div>
  );
}
