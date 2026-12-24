export type LogoCrop = { zoom: number; x: number; y: number };

export const defaultLogoCrop: LogoCrop = { zoom: 1, x: 0, y: 0 };

export function parseLogoCrop(value: unknown): LogoCrop | null {
  if (!value || typeof value !== "object") return null;
  const { zoom, x, y } = value as Record<string, unknown>;
  if (typeof zoom !== "number" || !Number.isFinite(zoom) || zoom < 1 || zoom > 4 ||
      typeof x !== "number" || !Number.isFinite(x) || Math.abs(x) > 2 ||
      typeof y !== "number" || !Number.isFinite(y) || Math.abs(y) > 2) return null;
  return { zoom, x, y };
}

export function constrainLogoCrop(crop: LogoCrop, ratio: number): LogoCrop {
  const zoom = Math.max(1, Math.min(4, crop.zoom));
  const maxX = Math.min(2, Math.max(0, (Math.max(1, ratio) * zoom - 1) / 2));
  const maxY = Math.min(2, Math.max(0, (Math.max(1, 1 / ratio) * zoom - 1) / 2));
  return { zoom, x: Math.max(-maxX, Math.min(maxX, crop.x)), y: Math.max(-maxY, Math.min(maxY, crop.y)) };
}
