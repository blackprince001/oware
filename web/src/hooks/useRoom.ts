import { useCallback, useEffect, useRef, useState } from "react";
import { wsUrl } from "../lib/api";
import { playerKey } from "../lib/player";
import type { GameState, RoomGone, RoomState } from "../lib/protocol";
import { fromMySide } from "../lib/rooms";

const RECONNECT_MS = 2000;

export interface RoomView {
  conn: "connecting" | "open" | "closed" | "gone";
  room: RoomState | null;
  /** When you may claim the win, on this browser's clock. */
  claimAt: number | null;
  stateSeq: number;
  drainStates: () => GameState[];
  play: (pit: number) => void;
  resign: () => void;
  claim: () => void;
  rematch: () => void;
  setPublic: (value: boolean) => void;
}

/** A shared game. Connects once `ready`, so the socket carries the client cookie. */
export function useRoom(code: string, watch: boolean, ready: boolean): RoomView {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [claimAt, setClaimAt] = useState<number | null>(null);
  const [conn, setConn] = useState<RoomView["conn"]>("connecting");
  const [stateSeq, setStateSeq] = useState(0);
  const socket = useRef<WebSocket | null>(null);
  const states = useRef<GameState[]>([]);

  useEffect(() => {
    if (!ready) return;
    let left = false;
    let reconnect: number | undefined;

    function connect() {
      const ws = new WebSocket(wsUrl(`/room/${encodeURIComponent(code)}`));
      socket.current = ws;
      ws.onopen = () => ws.send(JSON.stringify({ type: "join", key: playerKey(), watch }));
      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data) as RoomState | RoomGone;
        if (msg.type === "gone") {
          left = true;
          setConn("gone");
        } else if (msg.type === "room") {
          const mine = fromMySide(msg);
          if (mine.state) states.current.push(mine.state);
          setStateSeq((n) => n + 1);
          setRoom(mine);
          setClaimAt(mine.claim_ms === null ? null : Date.now() + mine.claim_ms);
          setConn("open");
        }
      };
      ws.onclose = () => {
        if (left) return;
        setConn("closed");
        reconnect = window.setTimeout(connect, RECONNECT_MS);
      };
    }

    connect();
    return () => {
      left = true;
      window.clearTimeout(reconnect);
      socket.current?.close();
    };
  }, [code, watch, ready]);

  const drainStates = useCallback(() => {
    const out = states.current;
    states.current = [];
    return out;
  }, []);

  const send = (payload: object) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(payload));
  };

  return {
    conn,
    room,
    claimAt,
    stateSeq,
    drainStates,
    play: (pit) => send({ type: "move", pit }),
    resign: () => send({ type: "resign" }),
    claim: () => send({ type: "claim" }),
    rematch: () => send({ type: "rematch" }),
    setPublic: (value) => send({ type: "public", public: value }),
  };
}
