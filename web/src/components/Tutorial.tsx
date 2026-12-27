import { Dialog } from "@base-ui/react/dialog";
import { useEffect, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { BoardView, type BoardFrame, type PitMark } from "./BoardView";
import { Button, IconButton } from "./Button";

interface Props {
  open: boolean;
  onClose: () => void;
}

interface Frame extends BoardFrame {
  marks?: Partial<Record<number, PitMark>>;
  hold: number;
}

function mark(pits: number[], as: PitMark): Frame["marks"] {
  return Object.fromEntries(pits.map((p) => [p, as]));
}

// Sowing path = list of pit indices to drop into, in order.
function buildDemo(
  start: number[],
  from: number,
  sowPath: number[],
  captureChain: number[] = [],
  forfeit = false,
): Frame[] {
  const frames: Frame[] = [];
  const zeroStore = { south: 0, north: 0 };

  // 1. Show source
  frames.push({ pits: [...start], stores: { ...zeroStore }, marks: { [from]: "active" }, hold: 700 });

  // 2. Pluck
  const plucked = [...start];
  plucked[from] = 0;
  frames.push({ pits: plucked, stores: { ...zeroStore }, marks: { [from]: "active" }, hold: 350 });

  // 3. Sow each
  let cur = plucked;
  for (const t of sowPath) {
    cur = [...cur];
    cur[t] += 1;
    frames.push({ pits: cur, stores: { ...zeroStore }, marks: { [t]: "active" }, hold: 380 });
  }

  // 4. Capture (or forfeit)
  let south = 0;
  if (forfeit && captureChain.length > 0) {
    frames.push({ pits: cur, stores: { south, north: 0 }, marks: mark(captureChain, "illegal"), hold: 1600 });
  } else {
    for (const p of captureChain) {
      const next = [...cur];
      south += next[p];
      next[p] = 0;
      cur = next;
      frames.push({ pits: cur, stores: { south, north: 0 }, marks: { [p]: "active" }, hold: 480 });
    }
  }

  // 5. Hold final
  frames.push({ pits: cur, stores: { south, north: 0 }, hold: 1500 });

  return frames;
}

interface Step {
  title: string;
  body: ReactNode;
  frames: Frame[];
}

const INITIAL_POSITION = [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4];

const STEPS: Step[] = [
  // 1. Board layout
  {
    title: "The board",
    body: (
      <>
        Your six pits are the <b>bottom row</b>. The opponent's pits are on top. Your store is
        the half-moon below them. Each pit starts with <b>4 seeds</b>.
      </>
    ),
    frames: [
      {
        pits: [...INITIAL_POSITION],
        stores: { south: 0, north: 0 },
        marks: mark([0, 1, 2, 3, 4, 5], "legal"),
        hold: 4000,
      },
    ],
  },

  // 2. Sowing
  {
    title: "Sowing",
    body: (
      <>
        Pick one of your pits. Scoop every seed and drop them one by one into the next pits going{" "}
        <b>anti-clockwise</b>. If you held 12+ seeds, you skip the source pit on the lap.
      </>
    ),
    frames: buildDemo(
      [0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      1,
      [2, 3, 4],
      [],
    ),
  },

  // 3. Single capture
  {
    title: "Capture",
    body: (
      <>
        If your last seed lands in an <b>opponent pit</b> that now totals <b>2 or 3</b>, you take
        those seeds into your store.
      </>
    ),
    frames: buildDemo(
      [0, 0, 4, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      2,
      [3, 4, 5, 6],
      [6],
    ),
  },

  // 4. Chain capture
  {
    title: "Chain capture",
    body: (
      <>
        After capturing, walk <b>backwards</b> through the opponent's row. Every adjacent pit also
        sitting at 2 or 3 is yours too. Stop at the first non-2/3 or at your own row.
      </>
    ),
    frames: buildDemo(
      [0, 0, 6, 0, 0, 0, 1, 2, 1, 0, 0, 0],
      2,
      [3, 4, 5, 6, 7, 8],
      [8, 7, 6],
    ),
  },

  // 5. Grand slam
  {
    title: "Grand slam",
    body: (
      <>
        If a capture would empty <b>every</b> opponent pit, the capture is <b>forfeited</b>. Sowing
        still happens, but nothing enters your store — the opponent must always have seeds to play.
      </>
    ),
    frames: buildDemo(
      [0, 0, 0, 0, 0, 2, 1, 1, 0, 0, 0, 0],
      5,
      [6, 7],
      [7, 6],
      true,
    ),
  },

  // 6. Must-feed
  {
    title: "Must feed",
    body: (
      <>
        If your opponent has <b>no seeds</b>, you must play a move that delivers at least one seed
        into their row. Moves that can't reach the opponent are illegal. If none of your moves can
        feed, the game ends.
      </>
    ),
    frames: [
      {
        pits: [1, 0, 0, 2, 0, 3, 0, 0, 0, 0, 0, 0],
        stores: { south: 0, north: 0 },
        marks: { 0: "illegal", 3: "illegal", 5: "legal" },
        hold: 4500,
      },
    ],
  },

  // 7. Winning
  {
    title: "Winning",
    body: (
      <>
        First player to capture <b>25 seeds</b> wins. <b>24–24</b> is a draw. If 100 plies pass
        without a capture, the game ends and each player keeps the seeds on their own side. These are the
        Abapa rules, used in tournaments across West Africa and the Caribbean.
      </>
    ),
    frames: [
      {
        pits: [1, 0, 2, 0, 1, 0, 0, 1, 0, 2, 0, 0],
        stores: { south: 25, north: 19 },
        hold: 4500,
      },
    ],
  },
];

function useFrameLoop(frames: Frame[]) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
    if (frames.length <= 1) return;
    let i = 0;
    let timer: number | null = null;
    const advance = () => {
      i = (i + 1) % frames.length;
      setIdx(i);
      timer = window.setTimeout(advance, frames[i].hold);
    };
    timer = window.setTimeout(advance, frames[0].hold);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [frames]);

  return frames[idx] ?? frames[0];
}

function Demo({ frames }: { frames: Frame[] }) {
  const frame = useFrameLoop(frames);
  return (
    <div className="mx-auto w-full max-w-md">
      <BoardView frame={frame} marks={frame.marks} />
    </div>
  );
}

export function Tutorial({ open, onClose }: Props) {
  const [stepIdx, setStepIdx] = useState(0);
  const step = STEPS[stepIdx];
  const isLast = stepIdx === STEPS.length - 1;

  const back = () => setStepIdx((i) => Math.max(0, i - 1));
  const next = () => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") next();
    if (e.key === "ArrowLeft") back();
  };

  return (
    <Dialog.Root open={open} onOpenChange={(nowOpen) => !nowOpen && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50 transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup
          onKeyDown={onKeyDown}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-[2rem] bg-page p-5 shadow-pop outline-none transition-[transform,opacity] duration-200 ease-out data-[ending-style]:scale-[0.97] data-[starting-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 sm:p-8"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-muted">
                How to play, {stepIdx + 1} of {STEPS.length}
              </p>
              <Dialog.Title className="font-display text-2xl font-medium">{step.title}</Dialog.Title>
            </div>
            <Dialog.Close render={<IconButton icon="close" label="Close" />} />
          </div>

          <Demo frames={step.frames} />

          <Dialog.Description className="min-h-[6.5rem] text-lg leading-relaxed sm:min-h-[5.5rem]">
            {step.body}
          </Dialog.Description>

          <div className="flex items-center justify-between gap-3">
            <Button look="quiet" onClick={back} disabled={stepIdx === 0}>
              Back
            </Button>
            <div aria-hidden="true" className="flex gap-1.5">
              {STEPS.map((s, i) => (
                <span
                  key={s.title}
                  className={`h-2 rounded-full transition-[width] duration-200 ${i === stepIdx ? "w-6 bg-ink" : "w-2 bg-soft"}`}
                />
              ))}
            </div>
            <Button look="primary" onClick={isLast ? onClose : next}>
              {isLast ? "Play" : "Next"}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
