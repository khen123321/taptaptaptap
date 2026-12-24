export type NetworkPoint = { x: number; y: number };
export type NetworkEdge = { from: NetworkPoint; to: NetworkPoint; direct: boolean };

const TAU = Math.PI * 2;
export const NODE_SIZE = 48;
const RING_GAP = 105;
const FIRST_RADIUS = 110;
const HORIZONTAL_SPREAD = 1.28;

/** Deterministic rings with staggered angles and short, non-crossing connections. */
export function buildNetwork(count: number) {
  const points: NetworkPoint[] = [];
  const edges: NetworkEdge[] = [];
  const center = { x: 0, y: 0 };
  let previous: NetworkPoint[] = [];
  let ring = 0;

  while (points.length < count) {
    const size = Math.min(10 * (ring + 1), count - points.length);
    const radius = FIRST_RADIUS + ring * RING_GAP;
    // Keep partial outer rings evenly distributed as well.
    const offset = -Math.PI / 2 + (ring % 2 ? Math.PI / (10 * (ring + 1)) : 0);
    const current = Array.from({ length: size }, (_, i) => {
      const angle = offset + i * TAU / size + (ring ? Math.sin(i * 2.17 + ring) * .025 * FIRST_RADIUS / radius : 0);
      const distance = radius + (ring ? Math.sin(i * 1.73 + ring * 2) * 4 : 0);
      return { x: distance * Math.cos(angle), y: distance * Math.sin(angle) };
    });
    for (let i = 0; i < current.length; i++) {
      const point = current[i];
      if (!ring) edges.push({ from: center, to: point, direct: true });
      else {
        // Connect to the nearest point on the preceding ring.
        const parent = previous.reduce((best, candidate) =>
          Math.hypot(candidate.x - point.x, candidate.y - point.y) <
          Math.hypot(best.x - point.x, best.y - point.y) ? candidate : best
        );
        edges.push({ from: parent, to: point, direct: false });
      }
    }
    points.push(...current);
    previous = current;
    ring++;
  }

  const extent = count ? FIRST_RADIUS + (ring - 1) * RING_GAP + NODE_SIZE / 2 : 60;
  for (const point of points) point.x *= HORIZONTAL_SPREAD;
  return { points, edges, extentX: extent * HORIZONTAL_SPREAD, extentY: extent };
}

export function trimEdge(edge: NetworkEdge) {
  const dx = edge.to.x - edge.from.x;
  const dy = edge.to.y - edge.from.y;
  const length = Math.hypot(dx, dy) || 1;
  const start = edge.direct ? 46 : NODE_SIZE / 2 + 2;
  const end = NODE_SIZE / 2 + 2;
  return {
    x1: Number((edge.from.x + dx / length * start).toFixed(3)),
    y1: Number((edge.from.y + dy / length * start).toFixed(3)),
    x2: Number((edge.to.x - dx / length * end).toFixed(3)),
    y2: Number((edge.to.y - dy / length * end).toFixed(3)),
  };
}
