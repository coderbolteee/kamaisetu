import { HelpCircle, X } from "lucide-react";
import { useState } from "react";

export function WhatIsThis({
  term,
  plainExplanation,
  exactTerm,
  buttonLabel = "What is this?",
}: {
  term: string;
  plainExplanation: string;
  exactTerm: string;
  buttonLabel?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-semibold text-[#14213D] hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200"
      >
        <HelpCircle className="h-3.5 w-3.5 text-[#20C997]" />
        <span>{buttonLabel}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={term}
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 text-[#14213D] shadow-2xl dark:bg-slate-900 dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">{term}</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {plainExplanation}
            </p>
            <div className="mt-3 rounded-xl bg-[#F4F6F8] p-2.5 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              Exact finance term: <strong>{exactTerm}</strong>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
