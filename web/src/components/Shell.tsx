import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useTheme } from "../hooks/useTheme";
import { isMuted, primeAudio, setMuted, subscribeMuted } from "../lib/audio";
import { IconButton } from "./Button";
import { Footer } from "./Footer";

const PAGES = [
  { id: "play", label: "Play", href: "#/" },
  { id: "live", label: "Live", href: "#/live" },
  { id: "match", label: "AI vs AI", href: "#/match" },
  { id: "games", label: "History", href: "#/games" },
  { id: "stats", label: "Stats", href: "#/stats?scope=all" },
  { id: "leaderboard", label: "Leaderboard", href: "#/leaderboard" },
] as const;

interface Props {
  page: (typeof PAGES)[number]["id"];
  title?: string;
  children: ReactNode;
}

export function Shell({ page, title, children }: Props) {
  const { dark, toggle } = useTheme();
  const [muted, setLocalMuted] = useState(isMuted());

  useEffect(() => subscribeMuted(setLocalMuted), []);

  // Browsers only allow sound after a gesture.
  useEffect(() => {
    window.addEventListener("pointerdown", primeAudio, { once: true });
    return () => window.removeEventListener("pointerdown", primeAudio);
  }, []);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1080px] flex-col px-4 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-4">
        <a href="#/" className="flex items-center gap-3 rounded-2xl font-display text-2xl font-semibold">
          <img src="/logo.png" alt="" className="h-11 w-11 rounded-2xl object-cover" />
          Oware
        </a>
        <nav aria-label="Pages" className="order-last flex w-full justify-between md:order-none md:w-auto md:gap-1">
          {PAGES.map((p) => (
            <a
              key={p.id}
              href={p.href}
              aria-current={p.id === page ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-2xl px-1 text-sm font-semibold transition-colors min-[360px]:px-1.5 min-[360px]:text-[15px] sm:px-3.5 sm:text-base ${
                p.id === page ? "text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {p.label}
            </a>
          ))}
        </nav>
        <div className="flex">
          <IconButton
            icon={muted ? "muted" : "sound"}
            label={muted ? "Turn sound on" : "Turn sound off"}
            onClick={() => setMuted(!muted)}
          />
          <IconButton
            icon={dark ? "sun" : "moon"}
            label={dark ? "Use light theme" : "Use dark theme"}
            onClick={toggle}
          />
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-6 pt-4">
        {title && <h1 className="font-display text-3xl font-medium">{title}</h1>}
        {children}
      </main>
      <Footer />
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="px-4 py-20 text-center text-lg text-muted">{children}</p>;
}
