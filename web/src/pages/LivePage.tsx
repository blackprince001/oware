import { useEffect, useState } from "react";
import { BoardView } from "../components/BoardView";
import { PlayFriend } from "../components/PlayFriend";
import { Notice, Shell } from "../components/Shell";
import { plural } from "../lib/labels";
import type { RoomState } from "../lib/protocol";
import { fetchRooms } from "../lib/rooms";

const REFRESH_MS = 4000;

export function LivePage() {
  const [rooms, setRooms] = useState<RoomState[] | "loading" | "failed">("loading");

  useEffect(() => {
    let left = false;
    let timer: number | undefined;
    const load = async () => {
      const found = await fetchRooms().catch(() => "failed" as const);
      if (left) return;
      setRooms(found);
      timer = window.setTimeout(load, REFRESH_MS);
    };
    void load();
    return () => {
      left = true;
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <Shell page="live" title="Live">
      {rooms === "loading" && <Notice>Loading…</Notice>}
      {rooms === "failed" && <Notice>Couldn't load the games. Trying again…</Notice>}
      {Array.isArray(rooms) && rooms.length === 0 && (
        <div className="flex flex-col items-center gap-5 py-16 text-center">
          <p className="text-lg text-muted">Nobody is playing right now.</p>
          <PlayFriend look="primary" />
        </div>
      )}
      {Array.isArray(rooms) && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <RoomCard key={room.code} room={room} />
          ))}
        </div>
      )}
    </Shell>
  );
}

function RoomCard({ room }: { room: RoomState }) {
  const { state, agents } = room;
  if (!state) return null;
  return (
    <a
      href={`#/room/${room.code}?watch=1`}
      className="flex flex-col gap-4 rounded-3xl bg-tile p-5 transition-[background-color,transform] duration-150 hover:bg-press active:scale-[0.99]"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-lg font-semibold">
          {room.kind === "friend" ? "Two players" : `${agents.south ?? "Player"} vs ${agents.north ?? "Player"}`}
        </span>
        <span className="shrink-0 font-display text-2xl font-medium tabular-nums">
          {state.stores.south}–{state.stores.north}
        </span>
      </div>
      <BoardView thumbnail frame={{ pits: state.pits, stores: state.stores }} />
      <div className="flex justify-between gap-3 text-[15px] text-muted">
        <span>{plural(state.ply, "move")}</span>
        {room.watchers > 0 && <span>{room.watchers} watching</span>}
      </div>
    </a>
  );
}
