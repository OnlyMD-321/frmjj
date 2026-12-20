"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";

/**
 * Circular avatar that doubles as an uploader: click to pick an image, which is
 * posted to /api/uploads/athlete-photo and persisted to the athlete.
 */
export function PhotoUploader({
  athleteId,
  photoUrl,
  initials,
  onUploaded,
}: {
  athleteId: string;
  photoUrl: string | null;
  initials: string;
  onUploaded: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Image files only");
    if (file.size > 4 * 1024 * 1024) return toast.error("Max 4 MB");

    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("athleteId", athleteId);
      const res = await fetch("/api/uploads/athlete-photo", {
        method: "POST",
        body: fd,
        credentials: "include",
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? "Upload failed");
      }
      const { url } = (await res.json()) as { url: string };
      toast.success("Photo updated");
      onUploaded(url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="group relative h-20 w-20 overflow-hidden rounded-full ring-2 ring-frmjj-gold/40"
        title="Change photo"
      >
        {photoUrl ? (
          <Image src={photoUrl} alt="" fill sizes="80px" unoptimized className="object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-frmjj-green/10 font-display text-2xl font-bold text-frmjj-green">
            {initials}
          </span>
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
          {busy ? <Loader2 size={20} className="animate-spin" /> : <Camera size={20} />}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={handleFile}
      />
    </>
  );
}
