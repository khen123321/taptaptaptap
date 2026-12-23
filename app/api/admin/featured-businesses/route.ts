import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-auth";
import { createSupabaseSecretClient } from "@/lib/supabase/server";
import sharp from "sharp";
import { revalidatePath } from "next/cache";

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
        .rotate().resize(384, 384, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      logoPath = `featured/${crypto.randomUUID()}.webp`;
      const { error } = await client.storage.from("featured-business-logos").upload(logoPath, bytes, { contentType: "image/webp" });
      if (error) throw Error();
    }
    if (!logoPath) return NextResponse.json({ error: "A logo is required." }, { status: 400 });
    const row = { name, description, location, website_url: website || null, logo_path: logoPath,
      is_visible: form.get("is_visible") === "on", display_order: order };
    const { error } = id ? await client.from("featured_businesses").update(row).eq("id", id)
      : await client.from("featured_businesses").insert(row);
    if (error) {
      if (logoPath !== previousPath) await client.storage.from("featured-business-logos").remove([logoPath]);
      throw Error();
    }
    if (previousPath && previousPath !== logoPath) await client.storage.from("featured-business-logos").remove([previousPath]);
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not save the business or process its logo." }, { status: 500 });
  }
}
