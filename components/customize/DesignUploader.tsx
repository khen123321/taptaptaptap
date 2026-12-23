"use client";

import { Trash2, UploadCloud } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { UploadedDesign } from "@/types/customize";

const acceptedTypes = ["image/png", "image/jpeg", "image/webp"];
const maxFileSize = 10 * 1024 * 1024;

type DesignUploaderProps = {
  uploadedImage: UploadedDesign | null;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => void;
};

export function DesignUploader({
  uploadedImage,
  onUpload,
  onRemove,
}: DesignUploaderProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file?: File) => {
    if (!file) return;

    if (!acceptedTypes.includes(file.type)) {
      setError("Upload a PNG, JPG, JPEG, or WEBP image.");
      return;
    }

    if (file.size > maxFileSize) {
      setError("File must be 10 MB or smaller.");
      return;
    }

    setError("");
    await onUpload(file);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  return (
    <div>
      <label
        htmlFor={inputId}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void handleFile(event.dataTransfer.files[0]);
        }}
        className={`flex min-h-20 cursor-pointer flex-wrap items-center justify-center gap-x-3 rounded-md border border-dashed p-3 text-center transition focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--accent)] sm:p-4 ${
          dragging
            ? "border-[var(--accent)] bg-[var(--accent-soft)]"
            : "theme-border bg-[var(--surface-secondary)] hover:border-[var(--accent)]"
        }`}
      >
        <UploadCloud className="h-5 w-5 theme-accent" aria-hidden />
        <span className="text-sm font-semibold theme-text">{uploadedImage ? "Replace Design" : "Upload Design"}</span>
        <span className="w-full break-all text-xs leading-5 theme-text-muted">
          {uploadedImage ? uploadedImage.fileName : "PNG, JPG or WebP up to 10 MB"}
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
      </label>

      {error ? (
        <p role="alert" className="mt-2 text-sm [color:var(--form-error)]">
          {error}
        </p>
      ) : null}

      {uploadedImage ? (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs theme-text-muted">
            {uploadedImage.width && uploadedImage.height
              ? `${uploadedImage.width} x ${uploadedImage.height}px`
              : "Image dimensions unavailable"}
          </p>
          <div>
            <button
              type="button"
              onClick={onRemove}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border theme-border px-3 text-sm font-semibold theme-text transition hover:border-red-400/60 hover:bg-red-500/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Remove
            </button>
          </div>
        </div>
      ) : null}

      <p className="mt-2 text-xs leading-5 theme-text-muted">
        By uploading artwork, you confirm that you have permission to use the
        design.
      </p>
    </div>
  );
}
