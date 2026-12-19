import { createHash } from "node:crypto";
import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import {
  audioTypes, drafts, extractRecording, getCharlotteCallDate, maxAudioBytes, objectPath,
  parsePastedCall, readCallDate, readFields, recording, reserveCallBooking, storageConfig, updateDraft,
} from "@/lib/housecall-voice";
import { assignedCallTechnicians, CallCustomerChoiceRequired, estimateTechnicianTravel, findHcpCustomers, hcpRequest, listHcpEmployees, resolveCallCustomer, scheduleConflicts, visitTimes, type HcpCustomer, type TechnicianTravel } from "@/lib/housecall-voice-dispatch";

export const maxDuration = 180;

function json(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

function recordingDraftId(fingerprint: string) {
  const id = createHash("sha256").update("dapl-dispatch-audio:" + fingerprint).digest("hex");
  return [id.slice(0, 8), id.slice(8, 12), "8" + id.slice(13, 16), "8" + id.slice(17, 20), id.slice(20, 32)].join("-");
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
      const callDate = readCallDate(input.callDate) || getCharlotteCallDate();
      const id = typeof input.fingerprint === "string" && /^[a-f0-9]{64}$/.test(input.fingerprint)
        ? recordingDraftId(input.fingerprint) : undefined;
      const [inserted] = await drafts(new URLSearchParams(id ? { on_conflict: "id" } : {}), "POST", {
        recording_name: name, audio_type: type, created_by: permissions.user.id,
        ...(id ? { id } : {}),
        fields: { callDate },
      }, id ? { ignoreDuplicateId: true } : undefined);
      const draft = inserted ?? await findDraft(id);
      if (draft.status !== "uploaded") return json({ draft, alreadyUploaded: true });
      const { url, headers } = storageConfig();
      const path = "/object/upload/sign/" + objectPath(draft);
      const response = await fetch(url + "/storage/v1" + path, {
        method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: "{}",
      });
      if (!response.ok) throw new Error("Could not start upload. Check the private Housecall Voice bucket.");
      const signed = await response.json();
      if (typeof signed.url !== "string") throw new Error("No signed recording upload URL was returned.");
      return json({ draft, uploadUrl: url + "/storage/v1" + signed.url, type: draft.audio_type, retryUpload: !inserted });
    }

    const draft = await findDraft(input.id);
    if (input.action === "open") return json({ draft });
    if (input.revision !== draft.revision) throw new Error("This draft has changed. Reopen it to see the latest version.");
    if (input.action === "process" && draft.status === "uploaded") {
      return json({ draft: await extractRecording(draft) });
    }
    if (draft.status !== "review") throw new Error("This draft cannot be edited in its current status.");
    if (input.action === "prepare") {
      if (draft.audio_type === "text/plain") throw new Error("Select an uploaded recording.");
      const fields = readFields(draft.fields);
      let conflicts: string[] | null = null;
      let travel: TechnicianTravel[] | undefined;
      let customers: HcpCustomer[] | undefined;
      fields.intakeReview = "";
      try {
        if (!fields.customer || !fields.street || !fields.city || !fields.state || !/^\d{5}(-\d{4})?$/.test(fields.zip)) {
          throw new Error("Confirm the customer name and complete service address.");
        }
        Object.assign(fields, await resolveCallCustomer(fields));
        if (!fields.problem) throw new Error("Confirm the service problem.");
        if (!fields.date || !fields.start || !fields.end) throw new Error("Confirm the visit date and start/end time.");
        if (!fields.technician) throw new Error("Select the technician for this visit.");
        const employees = (await listHcpEmployees()).filter(({ label }) =>
          label.trim().toLowerCase() === fields.technician.trim().toLowerCase());
        if (employees.length !== 1) throw new Error("Could not verify the assigned technician. Select the employee.");
        fields.employeeId = employees[0].id;
        const times = visitTimes(fields);
        if (Date.parse(times.startIso) <= Date.now()) {
          throw new Error("This visit is in the past. Confirm a new schedule.");
        }
        [conflicts, travel] = await Promise.all([
          scheduleConflicts(fields, times),
          input.includeTravel === true ? estimateTechnicianTravel(fields, times) : undefined,
        ]);
      } catch (error) {
        if (error instanceof CallCustomerChoiceRequired) customers = error.customers;
        fields.intakeReview = error instanceof Error ? error.message : "Review the draft before creating a job.";
      }
      return json({ draft: await updateDraft(draft, { fields, conflicts }), travel: travel?.[0]?.estimate, teamTravel: travel, customers });
    }

    const fields = readFields(input.fields);
    if (input.action === "save") return json({ draft: await updateDraft(draft, { fields, conflicts: null }) });
    if (input.action !== "check" && input.action !== "approve") throw new Error("Unknown action.");
    const resolveCustomer = input.resolveCustomer === true;
    if (input.action === "approve" && resolveCustomer) {
      if (!fields.customer || !fields.street || !fields.city || !fields.state || !/^\d{5}(-\d{4})?$/.test(fields.zip)) {
        throw new Error("Confirm the customer name and complete service address.");
      }
      const selected = typeof input.selectedCustomerId === "string" ? input.selectedCustomerId : undefined;
      fields.customerId = "";
      fields.addressId = "";
      try {
        Object.assign(fields, await resolveCallCustomer(fields, selected));
        fields.intakeReview = "";
      } catch (error) {
        if (!(error instanceof CallCustomerChoiceRequired)) throw error;
        fields.intakeReview = error.message;
        return json({ draft: await updateDraft(draft, { fields }), customers: error.customers });
      }
    }
    const times = visitTimes(fields);
    if (input.action === "check") {
      const [conflicts, travel] = await Promise.all([
        scheduleConflicts(fields, times),
        input.includeTravel === true ? estimateTechnicianTravel(fields, times) : undefined,
      ]);
      return json({ draft: await updateDraft(draft, { fields, conflicts }), conflicts, travel: travel?.[0]?.estimate, teamTravel: travel });
    }
    if (!fields.customerId && ((!resolveCustomer && input.newCustomer !== true) || !fields.customer || !fields.phone)) {
      throw new Error("Select an existing customer or confirm creation of a customer with a name and phone number.");
    }
    if (!fields.addressId && (!fields.street || !fields.city || !fields.state || !fields.zip ||
        (fields.customerId && !resolveCustomer && input.newAddress !== true))) {
      throw new Error("Select a service address or confirm creation of a service address with street, city, state and ZIP.");
    }
    const technicians = assignedCallTechnicians(fields);
    let pending = await reserveCallBooking(draft, fields, permissions.user.id);
    const restoreReview = () => updateDraft(pending, { status: "review" });
    let conflicts: string[];
    try {
      conflicts = await scheduleConflicts(fields, times);
    } catch (error) {
      await restoreReview();
      throw error;
    }
    const sameVisit = (["date", "start", "end", "technician", "employeeId"] as const)
      .every((field) => draft.fields[field] === fields[field]) &&
      JSON.stringify(draft.fields.additionalTechnicians ?? []) === JSON.stringify(fields.additionalTechnicians ?? []);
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
    const notifyCustomer = typeof input.notifyCustomer === "boolean" ? input.notifyCustomer : undefined;
    const result = await hcpRequest("/jobs", {
      customer_id: fields.customerId, address_id: fields.addressId,
      ...(notifyCustomer === undefined && {
        assigned_employee_ids: technicians.map(({ employeeId }) => employeeId),
        schedule: { scheduled_start: times.startIso, scheduled_end: times.endIso },
      }),
      notes,
    });
    const jobId = await readHcpWrite(result, "job creation", restoreReview);
    if (notifyCustomer !== undefined) {
      pending = await updateDraft(pending, { job_id: jobId });
      const scheduled = await hcpRequest("/jobs/" + encodeURIComponent(jobId) + "/schedule", {
        start_time: times.startIso,
        end_time: times.endIso,
        dispatched_employees: technicians.map(({ employeeId }) => ({ employee_id: employeeId })),
        notify: notifyCustomer,
      }, "PUT").catch(() => null);
      if (!scheduled?.ok) {
        throw new Error("Housecall Pro created job " + jobId + " but did not confirm scheduling. Check that job before taking further action.");
      }
    }
    return json({ draft: await updateDraft(pending, { status: "created", job_id: jobId }) });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not process this call." }, 400);
  }
}
