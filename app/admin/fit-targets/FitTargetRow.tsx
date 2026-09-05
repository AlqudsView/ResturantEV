"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { updatePositionFitAction } from "@/lib/actions/admin-crud";
import { DISC_TYPES, discTypeInfo, type DiscType } from "@/lib/scoring/disc";

const selectClass =
  "h-10 rounded-xl border border-[var(--border)] bg-white px-2 text-sm outline-none focus:border-[var(--primary)]";

function options(includeEmpty: boolean) {
  return (
    <>
      {includeEmpty ? <option value="">—</option> : null}
      {DISC_TYPES.map((type) => (
        <option key={type} value={type}>
          {type} — {discTypeInfo[type].labelAr}
        </option>
      ))}
    </>
  );
}

export function FitTargetRow({
  positionId,
  positionName,
  primary,
  secondary,
  watch
}: {
  positionId: string;
  positionName: string;
  primary: DiscType | null;
  secondary: DiscType | null;
  watch: DiscType | null;
}) {
  const [state, formAction, pending] = useActionState(
    updatePositionFitAction.bind(null, positionId),
    {}
  );

  return (
    <form
      action={formAction}
      className="grid items-center gap-2 rounded-xl border border-[var(--border)] bg-white p-3 sm:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
    >
      <span className="text-sm font-black">{positionName}</span>
      <select name="primary" defaultValue={primary ?? "D"} className={selectClass} aria-label="أساسي">
        {options(false)}
      </select>
      <select name="secondary" defaultValue={secondary ?? "C"} className={selectClass} aria-label="ثانوي">
        {options(false)}
      </select>
      <select name="watch" defaultValue={watch ?? ""} className={selectClass} aria-label="انتباه">
        {options(true)}
      </select>
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "..." : "حفظ"}
        </Button>
        {state.error ? (
          <span className="text-xs font-bold text-red-700">{state.error}</span>
        ) : state.success ? (
          <span className="text-xs font-bold text-emerald-700">✓</span>
        ) : null}
      </div>
    </form>
  );
}
