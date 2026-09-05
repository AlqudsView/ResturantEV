"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-4 text-sm font-bold hover:bg-[var(--muted)]"
    >
      <Printer className="h-4 w-4" />
      طباعة / حفظ PDF
    </button>
  );
}
