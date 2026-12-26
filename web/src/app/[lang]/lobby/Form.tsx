"use client";

import type { FormMark, Model } from "@/lib/model";
import { useT } from "@/i18n/client";

const MARK: Record<FormMark, string> = { W: "bg-good", D: "bg-muted", L: "bg-bad" };

/** Last five results as small bars: tall = win, middle = draw, short = loss. */
export function Form({ team, model, className = "" }: { team: string; model: Model; className?: string }) {
  const { t } = useT();
  const form = model.form(team);
  if (form.length === 0) return null;
  const text = t.lobby.formOf(team, form.map((f) => t.lobby.formMarks[f]).join(" "));
  return (
    <span role="img" aria-label={text} title={text} className={`flex h-3.5 shrink-0 items-end gap-[3px] ${className}`}>
      {form.map((f, i) => (
        <span key={i} className={`w-[5px] rounded-sm ${MARK[f]} ${f === "W" ? "h-full" : f === "D" ? "h-2" : "h-1"}`} />
      ))}
    </span>
  );
}
