import { redirect } from "next/navigation";
import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import {
  authorizePath, chatGptCallback, issuer, issueCode, readAuthorizationRequest,
} from "@/lib/chatgpt-draft-oauth";

async function decide(query: string, form: FormData) {
  "use server";
  const authorization = readAuthorizationRequest(new URLSearchParams(query));
  const { user, canReviewCallIntake } = await getCurrentAdminPermissions();
  const callback = new URL(chatGptCallback);
  if (!authorization) throw new Error("Invalid ChatGPT authorization request.");

  callback.searchParams.set("state", authorization.state);
  callback.searchParams.set("iss", issuer);
  if (!user || !canReviewCallIntake || form.get("decision") !== "allow") {
    callback.searchParams.set("error", "access_denied");
  } else {
    try {
      callback.searchParams.set("code", await issueCode(user.id, authorization.challenge));
    } catch {
      callback.searchParams.set("error", "server_error");
    }
  }
  redirect(callback.toString());
}

export default async function ChatGptConnectPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.set(key, value);
  }
  const authorization = readAuthorizationRequest(query);
  const { user, canReviewCallIntake } = await getCurrentAdminPermissions();
  if (authorization && !user) {
    redirect("/admin/leads/login?returnTo=" + encodeURIComponent(authorizePath + "?" + query));
  }
  return (
    <main className="mx-auto mt-12 max-w-lg rounded-xl border border-border bg-white p-6 text-foreground">
      <h1 className="text-2xl font-black text-primary">Connect ChatGPT to DAPL</h1>
      {!authorization ? <p className="mt-4">This connection request is invalid. Open the DAPL plugin in ChatGPT and try again.</p> :
        !canReviewCallIntake ? <p className="mt-4">This CRM account needs Housecall Pro call review access.</p> :
          <>
            <p className="mt-4">Allow ChatGPT to send call transcripts and suggested service details to the DAPL review queue as {user?.name}.</p>
            <p className="mt-2">A dispatcher reviews each draft and approves any job in DAPL.</p>
            <form action={decide.bind(null, query.toString())} className="mt-6 flex flex-wrap gap-3">
              <button name="decision" value="allow" className="rounded-lg bg-primary px-4 py-2 font-bold text-white">Allow draft submissions</button>
              <button name="decision" value="deny" className="rounded-lg border border-border px-4 py-2 font-bold">Cancel</button>
            </form>
          </>}
    </main>
  );
}
