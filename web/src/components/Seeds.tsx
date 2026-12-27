type Point = [x: number, y: number];

const SEED_R = 6.5;
const MAX_IN_PIT = 22;

/** Even rings, so every count reads as its own tidy shape. */
function pitLayout(count: number): Point[] {
  if (count === 1) return [[0, 0]];
  if (count <= 6) return ring(count, count === 2 ? 11 : 11 + count * 1.7);
  if (count <= 15) {
    const inner = count <= 9 ? 1 : count <= 12 ? 3 : 4;
    return [...ring(inner, inner === 1 ? 0 : 7 + inner * 1.8), ...ring(count - inner, 34)];
  }
  const inner = count - 19;
  return inner > 0
    ? [...ring(inner, inner === 1 ? 0 : 8), ...ring(7, 21), ...ring(12, 37)]
    : [...ring(count - 11, 18), ...ring(11, 36)];
}

function ring(count: number, radius: number): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI - Math.PI / (count % 2 ? 2 : count);
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
}

const HEAP_ROWS = [16, 14, 11, 7];
const HEAP_STEP = 19;

/** Captured seeds heap up from the flat side of the store. */
function heapLayout(count: number): Point[] {
  const points: Point[] = [];
  HEAP_ROWS.forEach((size, row) => {
    const inRow = Math.min(size, count - points.length);
    for (let i = 0; i < inRow; i++) {
      points.push([(i - (inRow - 1) / 2) * HEAP_STEP, -row * HEAP_STEP]);
    }
  });
  return points;
}

export function PitSeeds({ count }: { count: number }) {
  return <Dots points={count > 0 ? pitLayout(Math.min(count, MAX_IN_PIT)) : []} />;
}

export function StoreSeeds({ count }: { count: number }) {
  return <Dots points={heapLayout(count)} />;
}

export function Dots({ points }: { points: Point[] }) {
  return (
    <>
      {points.map(([x, y], i) => (
        <circle
          key={i}
          r={SEED_R}
          className="seed"
          style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }}
        />
      ))}
    </>
  );
}
