import { Mic, ShieldCheck, X } from "lucide-react";
import { Button } from "./ui";

export function MicConsentModal({
  open,
  onAccept,
  onCancel,
}: {
  open: boolean;
  onAccept: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Microphone Permission"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-[#14213D] shadow-2xl dark:bg-slate-900 dark:text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-lg font-bold">
            <Mic className="h-5 w-5 text-[#20C997]" />
            <span>Voice Input / बोलकर चलाएं</span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          Audio is processed only by your browser&apos;s speech service to understand your command.
          KamaiSetu <strong>never records or stores</strong> any audio.
        </p>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          आवाज़ केवल आपके ब्राउज़र की स्पीच सेवा से समझी जाती है। कमाईसेतु कोई ऑडियो रिकॉर्ड या सेव नहीं करता।
        </p>

        <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#20C997]/15 p-2.5 text-xs font-semibold text-[#14213D] dark:text-[#20C997]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>You can always use tap buttons instead.</span>
        </div>

        <div className="mt-4 flex gap-2">
          <Button variant="profit" className="flex-1" onClick={onAccept}>
            Allow Voice / अनुमति दें
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
