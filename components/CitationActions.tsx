"use client";

import { useState } from "react";

type CitationRecord = {
  title: string;
  author: string | null;
  year?: number | null;
  publisher?: string | null;
  isbn?: string | null;
  source?: string | null;
  url?: string | null;
  type?: "BOOK" | "ELEC";
};

function citationText(record: CitationRecord) {
  const author = record.author?.trim() || "Author not listed";
  const year = record.year ?? "n.d.";
  const source = record.publisher || record.source;
  return `${author} (${year}). ${record.title}.${source ? ` ${source}.` : ""}${record.isbn ? ` ISBN ${record.isbn}.` : ""}${record.url ? ` ${record.url}` : ""}`;
}

function risText(record: CitationRecord) {
  const field = (name: string, value?: string | number | null) =>
    value == null || String(value).trim() === ""
      ? ""
      : `${name}  - ${String(value).replaceAll(/[\r\n]+/gu, " ").trim()}\r\n`;
  return [
    `TY  - ${record.type || "BOOK"}\r\n`,
    field("TI", record.title),
    field("AU", record.author),
    field("PY", record.year),
    field("PB", record.publisher || record.source),
    field("SN", record.isbn),
    field("UR", record.url),
    "ER  - \r\n",
  ].join("");
}

export default function CitationActions({ record }: { record: CitationRecord }) {
  const [message, setMessage] = useState("");

  async function copyCitation() {
    try {
      await navigator.clipboard.writeText(citationText(record));
      setMessage("Citation copied.");
    } catch {
      setMessage("Copy is unavailable in this browser.");
    }
  }

  function downloadRis() {
    const file = new Blob([risText(record)], { type: "application/x-research-info-systems;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${record.title.slice(0, 64).replaceAll(/[^\p{L}\p{N}-]+/gu, "-") || "library-citation"}.ris`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage("RIS citation downloaded.");
  }

  return (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <button type="button" onClick={() => void copyCitation()} className="catalog-page-link min-h-11 px-4">Copy citation</button>
      <button type="button" onClick={downloadRis} className="catalog-page-link min-h-11 px-4">Export RIS</button>
      <span className="sr-only" aria-live="polite">{message}</span>
    </div>
  );
}
