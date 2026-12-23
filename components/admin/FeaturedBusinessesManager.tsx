"use client";

import { useEffect, useRef, useState } from "react";
import type { FeaturedBusiness } from "@/lib/featured-businesses";

export function FeaturedBusinessesManager({ businesses }: { businesses: (FeaturedBusiness & { logoUrl: string })[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const item = businesses.find(b => b.id === editing);
  async function submit(form: FormData) {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/featured-businesses", { method: "POST", body: form });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw Error(result.error || "Request failed.");
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Request failed.");
      setBusy(false);
    }
  }
  return <div className="grid gap-6 lg:grid-cols-2">
    <div className="grid content-start gap-3">
      <button className="rounded-md border theme-border p-3 theme-text" onClick={() => { setEditing(null); setMessage(""); }}>Add business</button>
      {businesses.map(b => <div key={b.id} className="flex items-center gap-3 rounded-md border theme-border p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={b.logoUrl} alt="" className="h-12 w-12 overflow-hidden rounded-full object-cover" />
        <div className="flex-1"><p className="font-semibold theme-text">{b.name}</p><p className="text-sm theme-text-muted">{b.is_visible ? "Visible" : "Hidden"}</p></div>
        <button className="theme-accent" onClick={() => { setEditing(b.id); setMessage(""); }}>Edit</button>
        <button className="text-red-500" disabled={busy} onClick={() => {
          if (!confirm("Delete this featured business?")) return;
          const form = new FormData(); form.set("action", "delete"); form.set("id", b.id); void submit(form);
        }}>Delete</button>
      </div>)}
    </div>
    <form key={editing ?? "new"} action={submit} className="grid content-start gap-4 rounded-md border theme-border p-4">
      <h2 className="text-lg font-bold theme-text">{item ? "Edit business" : "Add business"}</h2>
      <input type="hidden" name="id" value={item?.id ?? ""} />
      {(["name", "description", "location", "website_url", "display_order"] as const).map(key =>
        <label key={key} className="grid gap-1 text-sm font-semibold theme-text">
          {{ name: "Business name", description: "Description", location: "Location", website_url: "Website or social URL", display_order: "Display order" }[key]}
          <input name={key} defaultValue={item?.[key] ?? (key === "display_order" ? 0 : "")}
            required={["name", "description", "location"].includes(key)} type={key === "display_order" ? "number" : key === "website_url" ? "url" : "text"}
            className="min-h-11 rounded-md border theme-border bg-[var(--surface)] px-3 theme-text" />
        </label>)}
      <LogoPreview savedUrl={item?.logoUrl} />
      <label className="flex items-center gap-2 text-sm theme-text"><input type="checkbox" name="is_visible" defaultChecked={item?.is_visible ?? true} /> Visible on website</label>
      {message && <p role="alert" className="text-sm text-red-500">{message}</p>}
      <button disabled={busy} className="rounded-md bg-[var(--accent)] px-4 py-3 font-bold text-[var(--button-primary-text)]">Save business</button>
    </form>
  </div>;
}

function LogoPreview({ savedUrl }: { savedUrl?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const objectUrl = useRef<string | null>(null);

  useEffect(() => {
    return () => { if (objectUrl.current) URL.revokeObjectURL(objectUrl.current); };
  }, []);

  function releasePreview() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setPreview(null);
  }

  function remove() {
    if (input.current) input.current.value = "";
    setFile(null);
    releasePreview();
    setRemoved(true);
  }
  const url = file ? preview : removed ? undefined : savedUrl;
  return <div className="grid gap-2 text-sm theme-text">
    <span className="font-semibold">Logo</span>
    {url && <div className="h-28 w-28 overflow-hidden rounded-full">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Logo preview" className="h-full w-full overflow-hidden rounded-full object-cover" />
    </div>}
    <input ref={input} name="logo" type="file" accept="image/png,image/jpeg,image/webp"
      required={!savedUrl || removed} className="sr-only" tabIndex={-1}
      onChange={event => {
        const selected = event.target.files?.[0] ?? null;
        if (!selected) return;
        releasePreview();
        objectUrl.current = URL.createObjectURL(selected);
        setPreview(objectUrl.current);
        setFile(selected);
        if (selected) setRemoved(false);
      }} />
    <div className="flex gap-3">
      <button type="button" className="rounded-md border theme-border px-3 py-2 font-semibold" onClick={() => input.current?.click()}>
        {url || file ? "Replace Image" : "Choose Image"}
      </button>
      {(url || file) && <button type="button" className="rounded-md border theme-border px-3 py-2" onClick={remove}>Remove</button>}
    </div>
    {removed && savedUrl && !file && <p className="theme-text-muted">Choose a replacement logo to save this business.</p>}
  </div>;
}
