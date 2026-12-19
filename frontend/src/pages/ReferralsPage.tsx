import { Copy, Share2, Users } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button, Card, Input, LaneDivider, StatusBadge, useToast } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import type { TranslationKeys } from "../i18n/en";
import { fetchMyReferral, redeemReferralCode, type ReferralStats } from "../lib/api";

export function ReferralsPage({ t: _t }: { t: TranslationKeys }) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const uiLang = (typeof localStorage !== "undefined" ? localStorage.getItem("kamaisetu_lang") : null) || "en";

  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [friendCode, setFriendCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);

  const loadStats = () => {
    if (!accessToken) return;
    fetchMyReferral(accessToken)
      .then(setStats)
      .catch(() => {
        /* non-fatal */
      });
  };

  useEffect(() => {
    loadStats();
  }, [accessToken]);

  const inviteLink = stats?.invite_link || "https://kamaisetu.in/signup";
  const shareMessage =
    uiLang === "hi"
      ? `Main KamaiSetu par apni asli kamai aur petrol kharch ka hisaab rakhta hoon. Aap bhi free mein join karein: ${inviteLink}`
      : `I track my real delivery profit after petrol and vehicle costs on KamaiSetu. Join free: ${inviteLink}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "KamaiSetu",
          text: shareMessage,
          url: inviteLink,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareMessage);
      showToast("Invite link copied!", "success");
    } catch {
      showToast("Copy failed — use the WhatsApp button.", "warning");
    }
  };

  const handleRedeem = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !friendCode.trim()) return;
    setRedeeming(true);
    try {
      const res = await redeemReferralCode(accessToken, friendCode.trim());
      showToast(res.message, "success");
      setFriendCode("");
      loadStats();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not apply code", "error");
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card size="standard">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display flex items-center gap-2 text-2xl font-extrabold text-[#14213D] dark:text-white">
              <Users className="h-6 w-6 text-[#20C997]" />
              <span>Dost ko Bhejo / Invite Riders</span>
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Help fellow delivery partners know their real profit after fuel and costs.
            </p>
          </div>
          <StatusBadge
            status="profit"
            label={`Friends Joined: ${stats?.friends_joined ?? 0}`}
          />
        </div>

        <LaneDivider />

        <div className="rounded-xl bg-[#F4F6F8] p-4 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Your Personal Invite Code
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#14213D] dark:text-white">
            {stats?.code ?? "Sign in to view"}
          </p>
          <p className="mt-1 break-all text-xs text-slate-600 dark:text-slate-300">{inviteLink}</p>

          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95"
            >
              <Share2 className="h-4 w-4" />
              Dost ko bhejo (WhatsApp)
            </a>
            <Button
              type="button"
              variant="secondary"
              icon={<Copy className="h-4 w-4" />}
              onClick={() => void handleNativeShare()}
            >
              Share / Copy Link
            </Button>
          </div>
        </div>

        {stats?.rewards_enabled && (
          <p className="mt-3 rounded-lg bg-[#20C997]/15 px-3 py-2 text-xs font-semibold text-[#0F766E]">
            Referral rewards are currently active for verified new rider accounts.
          </p>
        )}

        <LaneDivider />

        <form onSubmit={handleRedeem} className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#14213D] dark:text-white">
            Have a friend&apos;s invite code?
          </h2>
          {stats?.already_redeemed_code ? (
            <p className="text-xs font-semibold text-[#20C997]">
              Applied code: {stats.already_redeemed_code}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Input
                label=""
                placeholder="e.g. KS-A1B2C3"
                value={friendCode}
                onChange={(e) => setFriendCode(e.target.value)}
              />
              <Button type="submit" variant="profit" loading={redeeming}>
                Apply Code
              </Button>
            </div>
          )}
        </form>
      </Card>
    </div>
  );
}
