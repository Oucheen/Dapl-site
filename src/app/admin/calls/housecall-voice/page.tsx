import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import VoiceReview from "./voice-review";

export default async function HousecallVoicePage({
  searchParams,
}: { searchParams: Promise<{ draft?: string | string[] }> }) {
  const { draft } = await searchParams;
  const draftId = typeof draft === "string" && /^[0-9a-f-]{36}$/i.test(draft) ? draft : undefined;
  const returnTo = "/admin/calls/housecall-voice" + (draftId ? "?draft=" + draftId : "");
  const { user, canReviewCallIntake } = await getCurrentAdminPermissions();
  if (!user) redirect("/admin/leads/login?returnTo=" + encodeURIComponent(returnTo));
  if (!canReviewCallIntake) notFound();

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 text-foreground sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/admin/calls" className="text-sm font-bold text-primary">← Calls</Link>
        <h1 className="mt-3 text-3xl font-black text-primary">Housecall Pro call review</h1>
        <VoiceReview initialDraftId={draftId} mapsApiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()} />
      </div>
    </main>
  );
}
