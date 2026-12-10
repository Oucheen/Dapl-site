import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import {
  listServiceZipCodes,
  serviceZipCodesTableSql,
  type ServiceZipCodeRecord,
} from "@/lib/supabase-service-zip-codes";
import {
  addServiceZipCodeAction,
  addServiceZipCodesBulkAction,
  deleteServiceZipCodeAction,
  updateServiceZipCodeAction,
} from "./actions";

export const dynamic = "force-dynamic";

function getQueryValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getNotice(value: string | string[] | undefined) {
  const notice = getQueryValue(value);

  if (notice === "added") return "ZIP code was added.";
  if (notice === "updated") return "ZIP code was updated.";
  if (notice === "deleted") return "ZIP code was deleted.";
  return "";
}

function getBulkNotice(searchParams: { added?: string | string[]; skipped?: string | string[] }) {
  const added = getQueryValue(searchParams.added) || "0";
  const skipped = getQueryValue(searchParams.skipped) || "0";
  return `Imported ${added} ZIP code${added === "1" ? "" : "s"}. Skipped ${skipped}.`;
}

function getError(value: string | string[] | undefined) {
  const error = getQueryValue(value);

  if (error === "zip_invalid") return "ZIP code must contain 5 digits.";
  if (error === "zip_duplicate") return "This ZIP code is already in the list.";
  if (error === "bulk_empty") return "Paste at least one valid 5-digit ZIP code.";
  if (error === "table_not_ready") return "Create the service ZIP codes table in Supabase first.";
  if (error === "delete_failed") return "Could not delete this ZIP code.";
  if (error === "save_failed") return "Could not save this ZIP code.";
  return "";
}

function ZipCodeRow({ zipCode }: { zipCode: ServiceZipCodeRecord }) {
  return (
    <article className="rounded-2xl border border-border bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <form action={updateServiceZipCodeAction} className="grid flex-1 gap-3 sm:grid-cols-[150px_1fr_auto] sm:items-end">
          <input type="hidden" name="id" value={zipCode.id} />
          <label className="grid gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
            ZIP code
            <input
              name="zipCode"
              defaultValue={zipCode.zip_code}
              inputMode="numeric"
              maxLength={5}
              className="rounded-lg border border-border bg-white px-3 py-3 text-sm font-bold text-foreground outline-none ring-primary/30 focus:border-primary focus:ring-2"
            />
          </label>
          <label className="grid gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
            Zone name (optional)
            <input
              name="label"
              defaultValue={zipCode.label ?? ""}
              placeholder="Charlotte / Greensboro"
              className="rounded-lg border border-border bg-white px-3 py-3 text-sm font-semibold normal-case tracking-normal text-foreground outline-none ring-primary/30 placeholder:text-muted focus:border-primary focus:ring-2"
            />
          </label>
          <label className="flex items-center gap-2 pb-3 text-sm font-bold text-primary">
            <input type="checkbox" name="isActive" defaultChecked={zipCode.is_active} className="h-4 w-4 rounded border-border text-primary" />
            Active
          </label>
          <button type="submit" className="rounded-lg bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 sm:col-start-3">
            Save
          </button>
        </form>
        <form action={deleteServiceZipCodeAction}>
          <input type="hidden" name="id" value={zipCode.id} />
          <button type="submit" className="rounded-lg border border-red-500/25 bg-white px-4 py-3 text-sm font-bold text-red-700 transition hover:bg-red-50">
            Delete
          </button>
        </form>
      </div>
      <p className="mt-3 text-xs font-bold text-muted">
        {zipCode.is_active ? "Used by Check ZIP" : "Disabled for Check ZIP"}
      </p>
    </article>
  );
}

export default async function ServiceZipCodesPage({
  searchParams,
}: {
  searchParams?: Promise<{ notice?: string | string[]; error?: string | string[]; added?: string | string[]; skipped?: string | string[] }>;
}) {
  const permissions = await getCurrentAdminPermissions();

  if (!permissions.user) {
    redirect("/admin/leads/login");
  }

  if (permissions.user.role !== "owner") {
    redirect("/admin");
  }

  const params = await searchParams;
  const notice = getNotice(params?.notice);
  const bulkNotice = getQueryValue(params?.notice) === "bulk_added" ? getBulkNotice({ added: params?.added, skipped: params?.skipped }) : "";
  const formError = getError(params?.error);
  let zipData: Awaited<ReturnType<typeof listServiceZipCodes>> = { zipCodes: [], ready: true, error: "" };
  let loadError = "";

  try {
    zipData = await listServiceZipCodes();
  } catch (caught) {
    loadError = caught instanceof Error ? caught.message : "Could not load service ZIP codes.";
  }

  return (
    <main className="min-h-screen bg-slate-50 text-foreground">
      <header className="border-b border-border bg-white">
        <div className="container-shell flex flex-col gap-4 py-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Link href="/admin" className="text-sm font-bold text-muted hover:text-primary">Back to admin</Link>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-primary">Service ZIP codes</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Only active ZIP codes will show as green service areas in Dispatch → Check ZIP.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/dispatch" className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground transition hover:bg-primary/90">Open Dispatch</Link>
            <Link href="/admin" className="rounded-full border border-primary/15 bg-white px-5 py-2.5 text-sm font-bold text-primary transition hover:bg-primary/5">Dashboard</Link>
          </div>
        </div>
      </header>

      <section className="container-shell py-8">
        {notice || bulkNotice ? <div className="mb-5 rounded-2xl border border-emerald-500/25 bg-emerald-50 p-5 text-sm font-bold text-emerald-800">{notice || bulkNotice}</div> : null}
        {formError ? <div className="mb-5 rounded-2xl border border-red-500/25 bg-red-50 p-5 text-sm font-bold text-red-700">{formError}</div> : null}
        {loadError ? <div className="mb-5 rounded-2xl border border-red-500/25 bg-red-50 p-5 text-sm text-red-700"><p className="font-black">Could not load service ZIP codes.</p><p className="mt-2 break-words">{loadError}</p></div> : null}

        {!zipData.ready ? (
          <section className="mb-6 rounded-2xl border border-amber-500/25 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
            <p className="font-black">Create the ZIP code table in Supabase once.</p>
            <p className="mt-2">Open Supabase → SQL Editor, run this SQL, then refresh this page.</p>
            <pre className="mt-4 max-h-96 overflow-auto rounded-xl bg-white p-4 text-xs leading-6 text-foreground">{serviceZipCodesTableSql}</pre>
          </section>
        ) : null}

        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Service area</p>
            <h2 className="mt-1 text-2xl font-black text-primary">Add allowed ZIP code</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Add only the ZIP codes your company accepts. You can disable a ZIP temporarily without deleting it.</p>
          </div>
          <form action={addServiceZipCodeAction} className="mt-5 grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
            <label className="grid gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
              ZIP code
              <input name="zipCode" inputMode="numeric" maxLength={5} placeholder="28027" className="rounded-lg border border-border bg-white px-3 py-3 text-sm font-bold text-foreground outline-none ring-primary/30 placeholder:text-muted focus:border-primary focus:ring-2" />
            </label>
            <label className="grid gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
              Zone name (optional)
              <input name="label" placeholder="Charlotte area" className="rounded-lg border border-border bg-white px-3 py-3 text-sm font-semibold normal-case tracking-normal text-foreground outline-none ring-primary/30 placeholder:text-muted focus:border-primary focus:ring-2" />
            </label>
            <button type="submit" className="rounded-lg bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition hover:bg-primary/90">Add ZIP</button>
          </form>
        </section>

        <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Bulk import</p>
            <h2 className="mt-1 text-2xl font-black text-primary">Add several ZIP codes at once</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Paste one ZIP per line, or separate them with commas. City and state labels will be detected automatically.</p>
          </div>
          <form action={addServiceZipCodesBulkAction} className="mt-5 grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
            <label className="grid gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
              ZIP codes
              <textarea name="zipCodes" rows={5} placeholder={"28027\n28031\n27407"} className="rounded-lg border border-border bg-white px-3 py-3 text-sm font-bold leading-6 text-foreground outline-none ring-primary/30 placeholder:text-muted focus:border-primary focus:ring-2" />
            </label>
            <button type="submit" className="rounded-lg bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition hover:bg-primary/90">Import ZIP codes</button>
          </form>
        </section>

        <section className="mt-6 grid gap-3">
          {zipData.zipCodes.length ? zipData.zipCodes.map((zipCode) => <ZipCodeRow key={zipCode.id} zipCode={zipCode} />) : <div className="rounded-2xl border border-dashed border-border bg-white p-8 text-center text-sm leading-6 text-muted">No ZIP codes configured yet.</div>}
        </section>
      </section>
    </main>
  );
}
