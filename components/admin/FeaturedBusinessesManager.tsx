"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import type { FeaturedBusiness } from "@/lib/featured-businesses";
import { CroppedLogo } from "@/components/ui/CroppedLogo";
import { defaultLogoCrop, constrainLogoCrop, type LogoCrop } from "@/lib/logo-crop";

type Business = FeaturedBusiness & { logoUrl: string };
type Operation = "Uploading logo..." | "Saving business..." | "Deleting...";
type Toast = { message: string; kind: "success" | "error" };

function sendForm(form: FormData, onUploaded: () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/api/admin/featured-businesses");
    request.upload.onload = onUploaded;
    request.onload = () => {
      let result: { error?: string };
      try { result = JSON.parse(request.responseText) as { error?: string }; }
      catch { reject(new Error("Unexpected server response. Please try again.")); return; }
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error(result.error || "Request failed. Please try again."));
    };
    request.onerror = () => reject(new Error("Network error. Please try again."));
    request.onabort = () => reject(new Error("Request cancelled. Please try again."));
    request.send(form);
  });
}

function Spinner() {
  return <span aria-hidden="true" className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />;
}

export function FeaturedBusinessesManager({ businesses }: { businesses: Business[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [deleting, setDeleting] = useState<Business | null>(null);
  const [operation, setOperation] = useState<Operation | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [crop, setCrop] = useState<LogoCrop>(defaultLogoCrop);
  const pending = useRef(false);
  const item = businesses.find(b => b.id === editing);
  const busy = operation !== null;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const closeDelete = useCallback(() => {
    if (!pending.current) setDeleting(null);
  }, []);

  async function submit(form: FormData, deletingId?: string) {
    if (pending.current) return;
    pending.current = true;
    const logo = form.get("logo");
    const uploading = !deletingId && logo instanceof File && logo.size > 0;
    setOperation(deletingId ? "Deleting..." : uploading ? "Uploading logo..." : "Saving business...");
    try {
      await sendForm(form, () => {
        if (uploading) setOperation("Saving business...");
      });
      setToast({ kind: "success", message: deletingId ? "Business deleted." : "Business saved." });
      if (deletingId) {
        setDeleting(null);
        if (editing === deletingId) {
          setEditing(null);
          setFormVersion(v => v + 1);
        }
      } else {
        setEditing(null);
        setCrop(defaultLogoCrop);
        setFormVersion(v => v + 1);
      }
      router.refresh();
    } catch (error) {
      setToast({ kind: "error", message: error instanceof Error ? error.message : "Request failed. Please try again." });
    } finally {
      pending.current = false;
      setOperation(null);
    }
  }

  function onSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pending.current) void submit(new FormData(event.currentTarget));
  }

  return <>
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="grid content-start gap-3">
        <button type="button" disabled={busy} className="rounded-md border theme-border p-3 theme-text disabled:opacity-50"
          onClick={() => { setEditing(null); setCrop(defaultLogoCrop); setFormVersion(v => v + 1); }}>Add business</button>
        {businesses.map(b => <div key={b.id} className="flex items-center gap-3 rounded-md border theme-border p-3">
          <div className="h-12 w-12 shrink-0"><CroppedLogo src={b.logoUrl} crop={b.logo_crop ?? undefined} /></div>
          <div className="min-w-0 flex-1"><p className="font-semibold theme-text">{b.name}</p><p className="text-sm theme-text-muted">{b.is_visible ? "Visible" : "Hidden"}</p></div>
          <button type="button" disabled={busy} className="min-h-11 px-2 theme-accent disabled:opacity-50"
            onClick={() => { setEditing(b.id); setCrop(b.logo_crop ?? defaultLogoCrop); }}>Edit</button>
          <button type="button" disabled={busy} className="min-h-11 px-2 text-red-500 disabled:opacity-50"
            onClick={() => setDeleting(b)}>Delete</button>
        </div>)}
      </div>
      <form key={`${editing ?? "new"}-${formVersion}`} onSubmit={onSave}
        className="grid content-start gap-4 rounded-md border theme-border p-4" aria-busy={busy}>
        <h2 className="text-lg font-bold theme-text">{item ? "Edit business" : "Add business"}</h2>
        <fieldset disabled={busy} className="contents">
          <input type="hidden" name="id" value={item?.id ?? ""} />
          {(["name", "description", "location", "website_url", "display_order"] as const).map(key =>
            <label key={key} className="grid gap-1 text-sm font-semibold theme-text">
              {{ name: "Business name", description: "Description", location: "Location", website_url: "Website or social URL", display_order: "Display order" }[key]}
              <input name={key} defaultValue={item?.[key] ?? (key === "display_order" ? 0 : "")}
                required={["name", "description", "location"].includes(key)} type={key === "display_order" ? "number" : key === "website_url" ? "url" : "text"}
                className="min-h-11 rounded-md border theme-border bg-[var(--surface)] px-3 theme-text" />
            </label>)}
          <input type="hidden" name="logo_crop" value={JSON.stringify(crop)} />
          <LogoPreview key={`${item?.id ?? "new"}-${formVersion}`} savedUrl={item?.logoUrl}
            crop={crop} onCrop={setCrop} />
          <label className="flex items-center gap-2 text-sm theme-text"><input type="checkbox" name="is_visible" defaultChecked={item?.is_visible ?? true} /> Visible on website</label>
          <button type="submit" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-3 font-bold text-[var(--button-primary-text)] disabled:opacity-60">
            {busy && !deleting ? <><Spinner /> {operation}</> : "Save business"}
          </button>
        </fieldset>
      </form>
    </div>
    {deleting && <Modal titleId="featured-delete-title" descriptionId="featured-delete-description" closeLabel="Close delete confirmation" onClose={closeDelete} className="max-w-md">
      <div className="space-y-4 p-5">
        <h2 id="featured-delete-title" className="text-xl font-bold theme-text">Delete business?</h2>
        <p id="featured-delete-description" className="theme-text-secondary">Delete {deleting.name} and its logo? This cannot be undone.</p>
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" disabled={busy} onClick={closeDelete} className="min-h-11 rounded-md border theme-border px-4 theme-text disabled:opacity-50">Cancel</button>
          <button type="button" disabled={busy} onClick={() => {
            const form = new FormData();
            form.set("action", "delete");
            form.set("id", deleting.id);
            void submit(form, deleting.id);
          }} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-red-600 px-4 font-semibold text-white disabled:opacity-60">
            {operation === "Deleting..." ? <><Spinner /> Deleting...</> : "Delete business"}
          </button>
        </div>
      </div>
    </Modal>}
    {toast && <div role={toast.kind === "error" ? "alert" : "status"}
      className={`fixed bottom-4 right-4 z-[100] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-lg border theme-border bg-[var(--surface)] p-4 shadow-lg theme-text ${toast.kind === "error" ? "border-l-4 border-l-red-500" : "border-l-4 border-l-[var(--accent)]"}`}>
      <span>{toast.message}</span>
      <button type="button" aria-label="Dismiss notification" className="min-h-11 px-2" onClick={() => setToast(null)}>Close</button>
    </div>}
  </>;
}

function LogoPreview({ savedUrl, crop, onCrop }: { savedUrl?: string; crop: LogoCrop; onCrop: (crop: LogoCrop) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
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
    onCrop(defaultLogoCrop);
  }
  const url = file ? preview : removed ? undefined : savedUrl;
  return <div className="grid gap-2 text-sm theme-text">
    <span className="font-semibold">Logo</span>
    {url && <div className="h-28 w-28 overflow-hidden rounded-full"><CroppedLogo src={url} crop={crop} alt="Logo preview" /></div>}
    <input ref={input} name="logo" type="file" accept="image/png,image/jpeg,image/webp"
      required={!savedUrl || removed} className="sr-only" tabIndex={-1}
      onInvalid={event => { event.preventDefault(); input.current?.nextElementSibling?.querySelector("button")?.focus(); }}
      onChange={event => {
        const selected = event.target.files?.[0] ?? null;
        if (!selected) return;
        releasePreview();
        objectUrl.current = URL.createObjectURL(selected);
        setPreview(objectUrl.current);
        setFile(selected);
        setRemoved(false);
        onCrop(defaultLogoCrop);
        setAdjusting(true);
      }} />
    <div className="flex gap-3">
      <button type="button" className="min-h-11 rounded-md border theme-border px-3 py-2 font-semibold" onClick={() => input.current?.click()}>
        {url || file ? "Replace Image" : "Choose Image"}
      </button>
      {(url || file) && <button type="button" className="min-h-11 rounded-md border theme-border px-3 py-2" onClick={remove}>Remove</button>}
      {url && <button type="button" className="min-h-11 rounded-md border theme-border px-3 py-2" onClick={() => setAdjusting(true)}>Adjust</button>}
    </div>
    {adjusting && url && <LogoAdjustment src={url} crop={crop} onCancel={() => setAdjusting(false)}
      onApply={value => { onCrop(value); setAdjusting(false); }} />}
    {removed && savedUrl && !file && <p className="theme-text-muted">Choose a replacement logo to save this business.</p>}
  </div>;
}

function LogoAdjustment({ src, crop, onCancel, onApply }: {
  src: string; crop: LogoCrop; onCancel: () => void; onApply: (crop: LogoCrop) => void;
}) {
  const [draft, setDraft] = useState(crop);
  const [ratio, setRatio] = useState(1);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; crop: LogoCrop; distance: number } | null>(null);

  function gesture() {
    const points = Array.from(pointers.current.values());
    if (!points.length) return null;
    return {
      x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
      y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
      distance: points.length > 1 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0,
    };
  }

  function rebase() {
    const current = gesture();
    drag.current = current ? { ...current, crop: draft } : null;
  }

  return <Modal titleId="logo-adjust-title" descriptionId="logo-adjust-description" closeLabel="Close logo adjustment"
    onClose={onCancel} className="max-w-md">
    <div className="space-y-4 p-5">
      <h2 id="logo-adjust-title" className="text-xl font-bold theme-text">Adjust logo</h2>
      <p id="logo-adjust-description" className="text-sm theme-text-secondary">Drag to position the image, or use the zoom slider.</p>
      <div className="mx-auto aspect-square w-full max-w-64 touch-none cursor-grab overflow-hidden rounded-full border-2 border-[var(--accent)] active:cursor-grabbing"
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          rebase();
        }}
        onPointerMove={event => {
          if (!pointers.current.has(event.pointerId) || !drag.current) return;
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          const current = gesture();
          if (!current) return;
          const base = drag.current;
          const size = event.currentTarget.clientWidth;
          const zoom = base.distance && current.distance ? base.crop.zoom * current.distance / base.distance : base.crop.zoom;
          setDraft(constrainLogoCrop({ zoom, x: base.crop.x + (current.x - base.x) / size,
            y: base.crop.y + (current.y - base.y) / size }, ratio));
        }}
        onPointerUp={event => { pointers.current.delete(event.pointerId); rebase(); }}
        onPointerCancel={event => { pointers.current.delete(event.pointerId); rebase(); }}>
        <CroppedLogo src={src} crop={draft} alt="Live circular crop preview" onLoadRatio={setRatio} />
      </div>
      <label className="grid gap-2 text-sm font-semibold theme-text">
        Zoom <span className="font-normal">{draft.zoom.toFixed(1)}×</span>
        <input type="range" min="1" max="4" step="0.1" value={draft.zoom} className="w-full accent-[var(--accent)]"
          onChange={event => setDraft(constrainLogoCrop({ ...draft, zoom: Number(event.target.value) }, ratio))} />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="min-h-11 rounded-md border theme-border px-4 theme-text"
          onClick={() => setDraft(defaultLogoCrop)}>Reset</button>
        <button type="button" className="min-h-11 rounded-md border theme-border px-4 theme-text" onClick={onCancel}>Cancel</button>
        <button type="button" className="min-h-11 rounded-md bg-[var(--accent)] px-4 font-semibold text-[var(--button-primary-text)]"
          onClick={() => onApply(draft)}>Apply</button>
      </div>
    </div>
  </Modal>;
}
