import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import { pricebookEntries } from "@/lib/pricebook";

export async function GET() {
  const { user } = await getCurrentAdminPermissions();
  if (!user) return new Response(null, { status: 401 });
  return Response.json({ entries: pricebookEntries }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
