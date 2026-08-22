"use client";

import { useCallback, useRef, useState } from "react";
import { UploadCloud, FileText, X } from "lucide-react";
import { cn } from "@/lib/utils";

const ACCEPTED_EXTENSIONS = [".pdf", ".csv"];

export function FileDropzone({ onChange }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [rejected, setRejected] = useState(false);

  const selectFile = useCallback(
    (selected) => {
      if (!selected) return;
      const name = selected.name.toLowerCase();
      if (!ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext))) {
        setRejected(true);
        setTimeout(() => setRejected(false), 1500);
        return;
      }
      setFile(selected);
      onChange?.(selected);
    },
    [onChange]
  );

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    selectFile(e.dataTransfer.files?.[0]);
  }

  function handleRemove(e) {
    e.stopPropagation();
    setFile(null);
    onChange?.(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  if (file) {
    return (
      <div className="flex animate-pop-in items-center justify-between gap-3 rounded-lg border border-moss/30 bg-moss/5 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-moss text-paper">
            <FileText className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{file.name}</p>
            <p className="text-xs text-ink/50">{(file.size / 1024).toFixed(0)} KB</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleRemove}
          className="shrink-0 rounded-full p-1.5 text-ink/40 transition hover:bg-ink/5 hover:text-ink"
          aria-label="Remove file"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed px-6 py-12 text-center transition-colors",
        rejected
          ? "border-red-400 bg-red-50"
          : isDragging
          ? "border-moss bg-moss/5"
          : "border-line bg-white/60 hover:border-moss/50 hover:bg-white"
      )}
    >
      <span
        className={cn(
          "flex h-12 w-12 items-center justify-center rounded-full bg-moss/10 text-moss transition-transform duration-200",
          isDragging ? "scale-110" : "animate-float"
        )}
      >
        <UploadCloud className="h-6 w-6" />
      </span>
      <div>
        <p className="text-sm font-medium text-ink">
          {rejected
            ? "Only PDF or CSV, please"
            : isDragging
            ? "Drop it right here"
            : "Drag your statement here, or click to browse"}
        </p>
        <p className="mt-1 text-xs text-ink/50">PDF or CSV, up to a few MB</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.csv"
        onChange={(e) => selectFile(e.target.files?.[0])}
        className="hidden"
      />
    </div>
  );
}
