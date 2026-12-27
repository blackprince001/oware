import { useEffect, useState } from "react";
import type { Kind, Scope } from "../lib/games";

export type Route =
  | { name: "play" }
  | { name: "live" }
  | { name: "room"; code: string; watch: boolean }
  | { name: "match" }
  | { name: "leaderboard" }
  | { name: "games"; scope: Scope; kind: Kind }
  | { name: "replay"; gameId: string; scope: Scope }
  | { name: "stats"; scope: Scope; kind: Kind };

function parseScope(qs: string): Scope {
  return qs.includes("scope=all") ? "all" : "mine";
}

function parseKind(qs: string): Kind {
  if (qs.includes("kind=match")) return "match";
  if (qs.includes("kind=friend")) return "friend";
  if (qs.includes("kind=all")) return "all";
  return "human";
}

function parse(): Route {
  const raw = window.location.hash.replace(/^#/, "");
  const [path, qs = ""] = raw.split("?");
  if (path === "" || path === "/" || path === "/play") return { name: "play" };
  if (path === "/live") return { name: "live" };
  if (path === "/match") return { name: "match" };
  if (path === "/leaderboard") return { name: "leaderboard" };
  if (path === "/games") return { name: "games", scope: parseScope(qs), kind: parseKind(qs) };
  if (path === "/stats") return { name: "stats", scope: parseScope(qs), kind: parseKind(qs) };
  const room = path.match(/^\/room\/([^/]+)$/);
  if (room) return { name: "room", code: room[1], watch: qs.includes("watch=1") };
  const m = path.match(/^\/games\/([^/]+)$/);
  if (m) return { name: "replay", gameId: m[1], scope: parseScope(qs) };
  return { name: "play" };
}

export function useHashRoute(): [Route, (path: string) => void] {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const onChange = () => setRoute(parse());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const navigate = (path: string) => {
    window.location.hash = path;
  };
  return [route, navigate];
}
