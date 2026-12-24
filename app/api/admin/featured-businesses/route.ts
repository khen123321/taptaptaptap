import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-auth";
import { createSupabaseSecretClient } from "@/lib/supabase/server";
import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { parseLogoCrop } from "@/lib/logo-crop";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if ((await getAdminAccess()).status !== "admin") return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const client = createSupabaseSecretClient();
  if (!client) return NextResponse.json({ error: "Storage unavailable." }, { status: 503 });
  try {
    const form = await request.formData();
    const action = String(form.get("action") ?? "save");
    const id = String(form.get("id") ?? "");
    if (id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
      return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
    if (action === "delete" && id) {
      const { data: previous, error: lookupError } = await client.from("featured_businesses").select("logo_path").eq("id", id).single();
      if (lookupError) throw Error();
      const { error } = await client.from("featured_businesses").delete().eq("id", id);
      if (error) throw Error();
      await client.storage.from("featured-business-logos").remove([previous.logo_path]);
      revalidatePath("/");
      return NextResponse.json({ ok: true });
    }
    if (action !== "save") return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    let crop: ReturnType<typeof parseLogoCrop> = null;
    if (form.has("logo_crop")) {
      try { crop = parseLogoCrop(JSON.parse(String(form.get("logo_crop")))); } catch { /* invalid JSON */ }
      if (!crop) return NextResponse.json({ error: "Invalid logo adjustment." }, { status: 400 });
      // Check before uploading: older databases cannot persist crop settings.
      const { error: schemaError } = await client.from("featured_businesses").select("logo_crop").limit(0);
      if (schemaError) {
        console.error("Featured business crop schema check failed", { code: schemaError.code });
        return NextResponse.json({
          error: schemaError.code === "PGRST204" || schemaError.code === "42703"
            ? "Logo adjustments require the pending database migration. Your form has not been saved."
            : "Could not verify logo settings. Please try again.",
        }, { status: 503 });
      }
    }
    const name = String(form.get("name") ?? "").trim();
    const description = String(form.get("description") ?? "").trim();
    const location = String(form.get("location") ?? "").trim();
    const website = String(form.get("website_url") ?? "").trim();
    const order = Number(form.get("display_order") ?? 0);
    if (!name || name.length > 120 || !description || description.length > 600 || !location || location.length > 160 ||
      !Number.isSafeInteger(order) || (website && !/^https?:\/\/[^\s]+$/i.test(website)))
      return NextResponse.json({ error: "Check the business details." }, { status: 400 });
    let logoPath = "";
    let previousPath = "";
    if (id) {
      const { data, error } = await client.from("featured_businesses").select("logo_path").eq("id", id).single();
      if (error) throw Error();
      logoPath = data.logo_path;
      previousPath = logoPath;
    }
    const file = form.get("logo");
    if (file instanceof File && file.size) {
      if (file.size > 5 * 1024 * 1024 || !["image/png", "image/jpeg", "image/webp"].includes(file.type))
        return NextResponse.json({ error: "Use a PNG, JPEG or WebP under 5 MB." }, { status: 400 });
      const bytes = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 25000000 })
        .rotate().webp({ lossless: true }).toBuffer();
      if (bytes.length > 1024 * 1024)
        return NextResponse.json({ error: "The lossless WebP exceeds the 1 MB storage limit. Please use a smaller image." }, { status: 400 });
      logoPath = `featured/${crypto.randomUUID()}.webp`;
      const { error } = await client.storage.from("featured-business-logos").upload(logoPath, bytes, { contentType: "image/webp" });
      if (error) {
        console.error("Featured logo upload failed", { status: error.statusCode });
        return NextResponse.json({ error: "Logo upload failed. Please try again." }, { status: 502 });
      }
    }
    if (!logoPath) return NextResponse.json({ error: "A logo is required." }, { status: 400 });
    const row = { name, description, location, website_url: website || null, logo_path: logoPath,
      ...(crop ? { logo_crop: crop } : {}),
      is_visible: form.get("is_visible") === "on", display_order: order };
    const { error } = id ? await client.from("featured_businesses").update(row).eq("id", id)
      : await client.from("featured_businesses").insert(row);
    if (error) {
      console.error("Featured business write failed", { code: error.code });
      if (logoPath !== previousPath) await client.storage.from("featured-business-logos").remove([logoPath]);
      throw Error();
    }
    if (previousPath && previousPath !== logoPath) await client.storage.from("featured-business-logos").remove([previousPath]);
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Featured business processing failed", { type: error instanceof Error ? error.name : "unknown" });
    return NextResponse.json({ error: "Could not save the business or process its logo." }, { status: 500 });
  }
}
