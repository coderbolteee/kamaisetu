import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, CheckCircle2, Lock, Mail, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import type { TranslationKeys } from "../i18n/en";
import { toFriendlyError } from "../lib/api";

const authAttemptTimestamps: Record<string, number[]> = {};
function checkAuthRateLimit(action: string, maxAttempts = 5, windowMs = 60_000): boolean {
  const now = Date.now();
  const list = (authAttemptTimestamps[action] || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxAttempts) {
    authAttemptTimestamps[action] = list;
    return false;
  }
  list.push(now);
  authAttemptTimestamps[action] = list;
  return true;
}

function AuthNotice({ t, isConfigured }: { t: TranslationKeys; isConfigured: boolean }) {
  if (isConfigured) return null;
  return (
    <div className="mb-4 rounded-xl border border-[#F4A261]/50 bg-[#F4A261]/15 p-3 text-sm text-[#14213D]">
      {t.auth.supabaseMissing}
    </div>
  );
}

export function LoginPage({ t }: { t: TranslationKeys }) {
  const { signIn, isConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || "/profile";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!checkAuthRateLimit("login")) {
      setError("Too many login attempts. Please wait a minute and try again.");
      return;
    }
    if (!email.includes("@")) {
      setError(t.auth.validationEmail);
      return;
    }
    if (password.length < 6) {
      setError(t.auth.validationPassword);
      return;
    }
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(toFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="font-display text-2xl font-bold text-[#14213D]">{t.auth.loginTitle}</h1>
      <div className="mt-4">
        <AuthNotice t={t} isConfigured={isConfigured} />
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">{t.auth.email}</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm focus:border-[#14213D] focus:outline-none"
              required
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">{t.auth.password}</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm focus:border-[#14213D] focus:outline-none"
              required
            />
          </div>
        </div>
        {error && (
          <div className="flex items-center gap-2 rounded-xl bg-[#E63946]/10 p-3 text-sm text-[#E63946]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#14213D] py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e325c] disabled:opacity-50"
        >
          {t.auth.loginBtn}
        </button>
      </form>
      <div className="mt-4 flex items-center justify-between text-sm">
        <Link to="/forgot-password" className="text-[#14213D] underline">
          {t.auth.forgotLink}
        </Link>
        <Link to="/register" className="font-semibold text-[#20C997] hover:underline">
          {t.nav.register}
        </Link>
      </div>
    </div>
  );
}

export function RegisterPage({ t }: { t: TranslationKeys }) {
  const { signUp, isConfigured } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    if (!checkAuthRateLimit("register")) {
      setError("Too many sign-up attempts. Please wait a minute and try again.");
      return;
    }
    if (!email.includes("@")) {
      setError(t.auth.validationEmail);
      return;
    }
    if (password.length < 6) {
      setError(t.auth.validationPassword);
      return;
    }
    setSubmitting(true);
    try {
      await signUp(email.trim(), password, fullName.trim());
      setSuccess(true);
    } catch (err) {
      setError(toFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="font-display text-2xl font-bold text-[#14213D]">{t.auth.registerTitle}</h1>
      <div className="mt-4">
        <AuthNotice t={t} isConfigured={isConfigured} />
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">{t.auth.fullName}</label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm focus:border-[#14213D] focus:outline-none"
              required
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">{t.auth.email}</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm focus:border-[#14213D] focus:outline-none"
              required
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">{t.auth.password}</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm focus:border-[#14213D] focus:outline-none"
              required
            />
          </div>
        </div>
        {error && (
          <div className="flex items-center gap-2 rounded-xl bg-[#E63946]/10 p-3 text-sm text-[#E63946]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="rounded-xl border border-[#20C997]/40 bg-[#20C997]/15 p-3.5 text-sm text-[#14213D]">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#20C997]" />
              <span>Check your email / अपना ईमेल जांचें</span>
            </div>
            <p className="mt-1 text-xs text-slate-700">{t.auth.registerSuccess}</p>
          </div>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#14213D] py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e325c] disabled:opacity-50"
        >
          {t.auth.registerBtn}
        </button>
      </form>
      <div className="mt-4 text-center text-sm text-slate-600">
        {t.auth.haveAccount}{" "}
        <Link to="/login" className="font-semibold text-[#14213D] underline">
          {t.nav.login}
        </Link>
      </div>
    </div>
  );
}

export function ForgotPasswordPage({ t }: { t: TranslationKeys }) {
  const { sendPasswordReset, isConfigured } = useAuth();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSent(false);
    if (!checkAuthRateLimit("forgot_password", 3, 60_000)) {
      setError("Too many password reset requests. Please wait a minute and try again.");
      return;
    }
    if (!email.includes("@")) {
      setError(t.auth.validationEmail);
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(toFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="font-display text-2xl font-bold text-[#14213D]">{t.auth.forgotTitle}</h1>
      <div className="mt-4">
        <AuthNotice t={t} isConfigured={isConfigured} />
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">{t.auth.email}</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-[#14213D] focus:outline-none"
            required
          />
        </div>
        {error && (
          <div className="rounded-xl bg-[#E63946]/10 p-3 text-sm text-[#E63946]">{error}</div>
        )}
        {sent && (
          <div className="rounded-xl bg-[#20C997]/15 p-3 text-sm text-[#14213D]">
            {t.auth.resetSent}
          </div>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#14213D] py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e325c] disabled:opacity-50"
        >
          {t.auth.sendResetBtn}
        </button>
      </form>
    </div>
  );
}

export function ResetPasswordPage({ t }: { t: TranslationKeys }) {
  const { updatePassword, isConfigured } = useAuth();
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError(t.auth.validationPassword);
      return;
    }
    setSubmitting(true);
    try {
      await updatePassword(password);
      setDone(true);
    } catch (err) {
      setError(toFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="font-display text-2xl font-bold text-[#14213D]">{t.auth.resetTitle}</h1>
      <div className="mt-4">
        <AuthNotice t={t} isConfigured={isConfigured} />
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">{t.auth.password}</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-[#14213D] focus:outline-none"
            required
          />
        </div>
        {error && (
          <div className="rounded-xl bg-[#E63946]/10 p-3 text-sm text-[#E63946]">{error}</div>
        )}
        {done && (
          <div className="rounded-xl bg-[#20C997]/15 p-3 text-sm text-[#14213D]">
            {t.auth.passwordUpdated}
          </div>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#14213D] py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e325c] disabled:opacity-50"
        >
          {t.auth.updatePasswordBtn}
        </button>
      </form>
    </div>
  );
}
