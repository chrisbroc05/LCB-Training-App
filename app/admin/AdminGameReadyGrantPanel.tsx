"use client";

import { useState } from "react";
import { adminFetchJson } from "@/lib/admin-fetch-shared";
import type { MemberDetail } from "@/app/admin/MemberDetailContent";

type AdminGameReadyGrantPanelProps = {
  memberId: string;
  membershipLevel: MemberDetail["membershipLevel"];
  onUpdated: (member: MemberDetail) => void;
};

export default function AdminGameReadyGrantPanel({
  memberId,
  membershipLevel,
  onUpdated,
}: AdminGameReadyGrantPanelProps) {
  const canGrant = membershipLevel === "PLUS";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!canGrant) {
    return null;
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const res = await adminFetchJson<{
        error?: string;
        message?: string;
        member?: MemberDetail;
      }>(
        `/api/admin/members/${memberId}/game-ready-grant`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
        { context: "admin-game-ready-grant", okUserMessage: "Unable to grant Game-Ready access." },
      );

      if (!res.ok || !res.data.member) {
        throw new Error(res.ok ? "Unable to grant Game-Ready access." : res.userMessage);
      }

      onUpdated(res.data.member);
      setSuccess(res.data.message ?? "Granted.");
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Unable to grant Game-Ready access.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4">
      <p className="text-sm font-semibold text-zinc-100">Game-Ready Hitter grant</p>
      <p className="mt-1 text-xs text-zinc-400">
        Give this Plus member access to Game-Ready Hitter without a purchase.
      </p>
      <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-3">
        <button
          type="submit"
          disabled={loading}
          className="rounded-full bg-[#22c55e] px-4 py-2 text-sm font-semibold text-black disabled:opacity-60"
        >
          {loading ? "Saving..." : "Grant Game-Ready access"}
        </button>
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        {success ? <p className="text-sm text-[#9df3bd]">{success}</p> : null}
      </form>
    </div>
  );
}