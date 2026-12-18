import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import {
  audioTypes, drafts, extractRecording, maxAudioBytes, objectPath,
  parsePastedCall, readCallDate, readFields, recording, storageConfig, updateDraft,
} from "@/lib/housecall-voice";
import { estimateVisitTravel, findHcpCustomers, hcpRequest, listHcpEmployees, scheduleConflicts, visitTimes } from "@/lib/housecall-voice-dispatch";

export const maxDuration = 180;

function json(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

async function findDraft(id: unknown) {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid draft ID.");
  const [draft] = await drafts(new URLSearchParams({ id: "eq." + id, limit: "1" }));
  if (!draft) throw new Error("Call draft not found.");
  return draft;
}

async function readHcpWrite(response: Response, operation: string, onRejected: () => Promise<unknown>) {
  if ([400, 401, 403, 404, 422, 429].includes(response.status)) {
    await onRejected();
    throw new Error("Housecall Pro rejected " + operation + " (" + response.status + "). Check the account and review the draft.");
  }
  if (!response.ok) throw new Error("Housecall Pro did not confirm " + operation + ". Check the account before retrying.");
  const data = await response.json();
  const id = data.id ?? data.job?.id ?? data.customer?.id ?? data.address?.id;
  if (typeof id !== "string" || !id.trim()) throw new Error("Housecall Pro did not return an ID for " + operation + ". Check the account.");
  return id;
}

export async function GET(request: Request) {
  if (!(await getCurrentAdminPermissions()).canReviewCallIntake) return json({ error: "Access denied." }, 403);
  try {
    const id = new URL(request.url).searchParams.get("audio");
    if (!id) return json({ drafts: await drafts(new URLSearchParams({
      select: "id,revision,recording_name,created_at,audio_type,fields,status,job_id,conflicts",
      order: "created_at.desc", limit: "50",
    })) });
    const draft = await findDraft(id);
    if (draft.audio_type === "text/plain") return json({ error: "This draft has no audio recording." }, 404);
    const audio = await recording(draft, request.headers.get("range"));
    if (!audio.ok) return json({ error: "Recording is unavailable." }, 404);
    const headers = new Headers({ "Content-Type": draft.audio_type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
    for (const name of ["content-length", "content-range", "accept-ranges"]) {
      const value = audio.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(audio.body, { status: audio.status, headers });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not load call drafts." }, 400);
  }
}

export async function POST(request: Request) {
  const permissions = await getCurrentAdminPermissions();
  if (!permissions.user || !permissions.canReviewCallIntake) return json({ error: "Access denied." }, 403);
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "Invalid origin." }, 403);

  try {
    const input = await request.json();
    if (input.action === "employees") return json({ employees: await listHcpEmployees() });
    if (input.action === "customers") {
      const search = typeof input.search === "string" ? input.search.trim().slice(0, 150) : "";
      if (search.length < 3) throw new Error("Enter at least three characters of a phone number or name.");
      return json({ customers: await findHcpCustomers(search) });
    }
    if (input.action === "paste") {
      const [draft] = await drafts(new URLSearchParams(), "POST", {
        ...parsePastedCall(input.text, readCallDate(input.callDate)), recording_name: "Pasted from ChatGPT",
        audio_type: "text/plain", created_by: permissions.user.id, status: "review",
      });
      if (!draft) throw new Error("Could not create the call draft.");
      return json({ draft }, 201);
    }
    if (input.action === "upload") {
      const name = typeof input.name === "string" ? input.name.replace(/[^\w. -]/g, "_").slice(-150) : "";
      const extension = name.includes(".") ? name.split(".").at(-1)!.toLowerCase() : "";
      const type = Object.hasOwn(audioTypes, extension) ? audioTypes[extension] : "";
      if (!type || !Number.isInteger(input.size) || input.size < 1 || input.size > maxAudioBytes) {
        throw new Error("Choose an MP3, M4A, MP4, WAV, WebM or OGG recording up to 24 MB.");
      }
      const callDate = readCallDate(input.callDate);
      const [draft] = await drafts(new URLSearchParams(), "POST", {
        recording_name: name, audio_type: type, created_by: permissions.user.id,
        ...(callDate ? { fields: { callDate } } : {}),
      });
      const { url, headers } = storageConfig();
      const path = "/object/upload/sign/" + objectPath(draft);
      const response = await fetch(url + "/storage/v1" + path, {
        method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: "{}",
      });
      if (!response.ok) throw new Error("Could not start upload. Check the private Housecall Voice bucket.");
      const signed = await response.json();
      if (typeof signed.url !== "string") throw new Error("No signed recording upload URL was returned.");
      return json({ draft, uploadUrl: url + "/storage/v1" + signed.url, type });
    }

    const draft = await findDraft(input.id);
    if (input.action === "open") return json({ draft });
    if (input.revision !== draft.revision) throw new Error("This draft has changed. Reopen it to see the latest version.");
    if (input.action === "process" && draft.status === "uploaded") {
      return json({ draft: await extractRecording(draft) });
    }
    if (draft.status !== "review") throw new Error("This draft cannot be edited in its current status.");
    const fields = readFields(input.fields);
    if (input.action === "save") return json({ draft: await updateDraft(draft, { fields, conflicts: null }) });
    if (input.action !== "check" && input.action !== "approve") throw new Error("Unknown action.");

    const times = visitTimes(fields);
    if (input.action === "check") {
      const [conflicts, travel] = await Promise.all([
        scheduleConflicts(fields, times),
        input.includeTravel === true ? estimateVisitTravel(fields, times) : undefined,
      ]);
      return json({ draft: await updateDraft(draft, { fields, conflicts }), conflicts, travel });
    }
    if (!fields.customerId && (input.newCustomer !== true || !fields.customer || !fields.phone)) {
      throw new Error("Select an existing customer or confirm creation of a customer with a name and phone number.");
    }
    if (!fields.addressId && (!fields.street || !fields.city || !fields.state || !fields.zip ||
        (fields.customerId && input.newAddress !== true))) {
      throw new Error("Select a service address or confirm creation of a service address with street, city, state and ZIP.");
    }
    let pending = await updateDraft(draft, {
      fields, status: "sending", approved_by: permissions.user.id,
      booking_employee: fields.employeeId, booking_date: fields.date,
    });
    const restoreReview = () => updateDraft(pending, { status: "review" });
    let conflicts: string[];
    try {
      conflicts = await scheduleConflicts(fields, times);
    } catch (error) {
      await restoreReview();
      throw error;
    }
    const sameVisit = (["date", "start", "end", "technician", "employeeId"] as const)
      .every((field) => draft.fields[field] === fields[field]);
    const confirmedConflicts = new Set(input.confirmOverlap === true && sameVisit ? draft.conflicts : []);
    if (conflicts.some((conflict) => !confirmedConflicts.has(conflict))) {
      return json({ draft: await updateDraft(pending, { status: "review", conflicts }), conflicts });
    }
    // Preserve the checked overlaps if an external write succeeds or its result is uncertain.
    pending = await updateDraft(pending, { conflicts });
    if (!fields.customerId) {
      const [firstName, ...lastName] = fields.customer.split(/\s+/);
      fields.customerId = await readHcpWrite(await hcpRequest("/customers", {
        first_name: firstName, last_name: lastName.join(" "), mobile_number: fields.phone,
      }), "customer creation", restoreReview);
      pending = await updateDraft(pending, { fields });
    }
    if (!fields.addressId) {
      const path = "/customers/" + encodeURIComponent(fields.customerId) + "/addresses";
      fields.addressId = await readHcpWrite(await hcpRequest(path, {
        street: fields.street, street_line_2: fields.unit, city: fields.city,
        state: fields.state, zip: fields.zip, country: "US",
      }), "address creation", restoreReview);
      pending = await updateDraft(pending, { fields });
    }
    const notes = [
      [fields.appliance, fields.model].filter(Boolean).join(" "),
      fields.problem, fields.notes, "DAPL call draft " + draft.id,
    ].filter(Boolean).join("\n");
    const result = await hcpRequest("/jobs", {
      customer_id: fields.customerId, address_id: fields.addressId,
      assigned_employee_ids: [fields.employeeId],
      schedule: { scheduled_start: times.startIso, scheduled_end: times.endIso },
      notes,
    });
    const jobId = await readHcpWrite(result, "job creation", restoreReview);
    return json({ draft: await updateDraft(pending, { status: "created", job_id: jobId }) });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not process this call." }, 400);
  }
}
