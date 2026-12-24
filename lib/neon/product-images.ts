import "server-only";
import { neonAdminQuery } from "./admin-query";
import { neonQuery } from "./db";

const validPath = /^[a-zA-Z0-9_-]+\/[0-9a-f-]{36}\.(png|jpg|webp)$/;

export async function storeProductImage(file: File, extension: string, uploadId: string) {
  const key = `${uploadId || "drafts"}/${crypto.randomUUID()}.${extension}`;
  if (!validPath.test(key) || file.size > 5 * 1024 * 1024) throw new Error("Invalid image.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const valid = extension === "png" ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) :
    extension === "jpg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 :
    bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  if (!valid) throw new Error("Invalid image.");
  await neonAdminQuery("insert into public.product_image_assets (object_key, content_type, image_bytes) values ($1,$2,$3)",
    [key, file.type, bytes]);
  return key;
}

export async function readProductImage(key: string) {
  if (!validPath.test(key)) return null;
  const [row] = await neonQuery<{ image_bytes: Buffer; content_type: string }>(
    "select image_bytes, content_type from public.product_image_display where object_key=$1", [key]);
  return row ? { bytes: row.image_bytes, type: row.content_type } : null;
}
