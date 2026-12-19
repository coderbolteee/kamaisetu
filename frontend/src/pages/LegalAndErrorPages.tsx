import { FileText, Home, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { Card, LaneDivider, StatusBadge } from "../components/ui";

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-10">
      <Card size="standard" className="text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[#F4A261]" />
        <h1 className="mt-3 font-display text-2xl font-extrabold text-[#14213D] dark:text-white">
          Page Not Found (404)
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Yeh page nahi mila / This page does not exist.
        </p>
        <Link
          to="/dashboard"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#20C997] px-5 py-2.5 text-sm font-bold text-[#14213D]"
        >
          <Home className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </Card>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="space-y-4">
      <Card size="standard">
        <StatusBadge status="caution" label="Draft — to be reviewed by a lawyer before launch" />
        <h1 className="mt-3 font-display flex items-center gap-2 text-2xl font-extrabold text-[#14213D] dark:text-white">
          <FileText className="h-6 w-6 text-[#20C997]" />
          <span>Privacy Policy / गोपनीयता नीति (Draft)</span>
        </h1>

        <div className="mt-4 rounded-xl bg-[#F4F6F8] p-4 text-sm text-[#14213D] dark:bg-slate-900 dark:text-slate-200">
          <p className="font-bold">Plain-Language Summary / सरल सारांश:</p>
          <p className="mt-1">
            KamaiSetu stores only the payouts, expenses, shift hours, and vehicle settings you enter. We never sell your data, never share your earnings with delivery platforms, and never record voice audio.
          </p>
          <p className="mt-1">
            KamaiSetu केवल वही कमाई, खर्च और शिफ्ट डेटा रखता है जो आप खुद दर्ज करते हैं। हम आपका डेटा कभी नहीं बेचते और न ही किसी डिलीवरी ऐप को देते हैं।
          </p>
        </div>

        <LaneDivider />

        <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
          <p><strong>1. What is collected:</strong> Account email, profile preferences, self-entered earnings, expenses, shift durations, and optional vehicle specs.</p>
          <p><strong>2. Why it is collected:</strong> Solely to calculate your net take-home profit, leaks, EV comparison, and downloadable reports.</p>
          <p><strong>3. Retention &amp; Deletion:</strong> Kept until you tap &ldquo;Delete All My Data&rdquo; in Profile or Privacy Centre, which erases records, uploads, and saved reports.</p>
          <p><strong>4. Optional Heatmap Contribution:</strong> Strictly opt-in and anonymised; shown only when at least 20 observations from 5+ riders exist.</p>
          <p><strong>5. Contact:</strong> support@kamaisetu.in</p>
        </div>
      </Card>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="space-y-4">
      <Card size="standard">
        <StatusBadge status="caution" label="Draft — to be reviewed by a lawyer before launch" />
        <h1 className="mt-3 font-display flex items-center gap-2 text-2xl font-extrabold text-[#14213D] dark:text-white">
          <FileText className="h-6 w-6 text-[#20C997]" />
          <span>Terms of Use / उपयोग की शर्तें (Draft)</span>
        </h1>

        <div className="mt-4 rounded-xl bg-[#F4F6F8] p-4 text-sm text-[#14213D] dark:bg-slate-900 dark:text-slate-200">
          <p className="font-bold">Plain-Language Summary / सरल सारांश:</p>
          <p className="mt-1">
            KamaiSetu is an independent, self-reported financial tool for delivery riders. It does not connect to delivery apps, does not auto-accept orders, and does not provide legal, tax, or loan advice.
          </p>
          <p className="mt-1">
            KamaiSetu राइडर्स के लिए एक स्वतंत्र हिसाब-किताब टूल है। यह किसी डिलीवरी ऐप से नहीं जुड़ता और कानूनी, टैक्स या लोन सलाह नहीं देता।
          </p>
        </div>

        <LaneDivider />

        <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
          <p><strong>1. Independent Tool:</strong> KamaiSetu is not affiliated with Zomato, Swiggy, Blinkit, Zepto, or Rapido.</p>
          <p><strong>2. Self-Reported Figures:</strong> All dashboards and PDFs reflect user-entered data and clearly labelled estimates.</p>
          <p><strong>3. No Professional Advice:</strong> Assistant replies and calculators are informational only, not tax, legal, or financial advice.</p>
          <p><strong>4. Contact:</strong> support@kamaisetu.in</p>
        </div>
      </Card>
    </div>
  );
}
