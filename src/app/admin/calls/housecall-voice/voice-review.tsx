"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AddressMapPreview } from "@/components/admin/dispatch-map";
import DispatchAddressInput from "./dispatch-address-input";
import type { CallService, Draft, Fields } from "@/lib/housecall-voice";
import type { HcpCustomer, HcpOption, TechnicianTravel } from "@/lib/housecall-voice-dispatch";
import type { CallAddressValidation } from "@/lib/housecall-address-validation";
import type { PricebookEntry } from "@/lib/pricebook";

const endpoint = "/api/admin/housecall-voice";
const recordingStages = {
  upload: "Uploading recording…",
  transcribe: "Transcribing recording…",
  prepare: "Preparing the draft…",
};
const inputClass = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm";
const buttonClass = "rounded-lg border border-border bg-white px-3 py-2 text-sm font-bold text-primary disabled:opacity-50";
const primaryClass = "rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50";
const travelTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});
function formatVisitTime(value: string) {
  const [hours, minutes] = value.split(":");
  const hour = Number(hours);
  return /^\d{2}:\d{2}$/.test(value) && hour < 24 && Number(minutes) < 60
    ? (hour % 12 || 12) + ":" + minutes + (hour < 12 ? " AM" : " PM")
    : value;
}

const visitTimeOptions = Array.from({ length: 96 }, (_, index) => {
  const hour = Math.floor(index / 4);
  const minute = String((index % 4) * 15).padStart(2, "0");
  return String(hour).padStart(2, "0") + ":" + minute;
});
const visitTimeValues = new Set(visitTimeOptions);
const dispatchVisitTimeOptions = visitTimeOptions.filter((time) => time >= "07:00" && time <= "20:00");
const dispatchVisitTimeValues = new Set(dispatchVisitTimeOptions);
const chatGptPrompt = "Transcribe the attached appliance repair call. Return one JSON object with string fields transcript, customer, phone, address, street, unit, city, state, zip, appliance, model, problem, notes, date, relativeVisitDate, start, and end. Put the complete transcript in transcript. Use YYYY-MM-DD only if the complete visit date is stated. If both parties agree the visit is today or tomorrow, set relativeVisitDate to today or tomorrow and leave date blank. Use 24-hour HH:MM for confirmed times in Eastern Time. Leave unknown fields blank. Include only facts stated in the call and omit payment credentials.";
const editFields: { key: Exclude<keyof Fields, "additionalTechnicians" | "services">; label: string; type?: string }[] = [
  { key: "customer", label: "Customer" }, { key: "phone", label: "Phone", type: "tel" },
  { key: "address", label: "Service address" }, { key: "appliance", label: "Appliance" },
  { key: "model", label: "Model" }, { key: "problem", label: "Reported problem", type: "textarea" },
  { key: "notes", label: "Notes for technician", type: "textarea" },
  { key: "date", label: "Visit date", type: "date" }, { key: "start", label: "Start (ET)", type: "time" },
  { key: "end", label: "End (ET)", type: "time" },
];
const addressFields = [
  ["street", "Street"], ["unit", "Unit"], ["city", "City"], ["state", "State"], ["zip", "ZIP"],
] as const;
const emptyService: CallService = { name: "", description: "", quantity: "1", price: "", taxable: false };
const serviceCall: CallService = {
  ...emptyService,
  name: "Service Call & Diagnostic Fee",
  description: "Our service call includes an on-site appliance diagnosis and a repair estimate. If you decide to proceed with the repair, the diagnostic fee will be applied toward the repair cost.",
  price: "78.00",
};
const favoriteServices: CallService[] = [
  {
    ...serviceCall,
    name: "Commercial Appliance Service Call & Diagnostic Fee",
    description: "Our service call includes an on-site diagnosis of commercial equipment and a repair estimate. If you decide to proceed with the repair, the diagnostic fee will be applied toward the repair cost.",
    price: "100.00",
  },
  serviceCall,
];

type Result = {
  drafts?: Draft[]; draft?: Draft; uploadUrl?: string; type?: string;
  customers?: HcpCustomer[]; employees?: HcpOption[]; teamTravel?: TechnicianTravel[]; error?: string;
  alreadyUploaded?: boolean; retryUpload?: boolean;
  addressValidation?: CallAddressValidation;
};

async function request(body?: object): Promise<Result> {
  const response = await fetch(endpoint, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : { cache: "no-store" });
  const data = await response.json() as Result;
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}

const statuses: Record<Draft["status"], string> = {
  uploaded: "Awaiting transcription", review: "Needs review",
  sending: "Awaiting HCP verification", created: "Job created",
};

export default function VoiceReview({ initialDraftId, showTravel = false, prepareDraft = false, compact = false, mapsApiKey }: {
  initialDraftId?: string; showTravel?: boolean; prepareDraft?: boolean; compact?: boolean; mapsApiKey?: string;
}) {
  const [rows, setRows] = useState<Draft[]>([]);
  const [draft, setDraft] = useState<Draft>();
  const [fields, setFields] = useState<Partial<Fields>>({});
  const [busy, setBusy] = useState("");
  const recordingInput = useRef<HTMLInputElement>(null);
  const processingRecording = Object.values(recordingStages).includes(busy);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [travel, setTravel] = useState<TechnicianTravel[]>();
  const [showAddressMap, setShowAddressMap] = useState(false);
  const [addressValidation, setAddressValidation] = useState<CallAddressValidation | { status: "kept" }>();
  const [editingAddress, setEditingAddress] = useState(false);
  const [addressSuggestionQuery, setAddressSuggestionQuery] = useState<string>();
  const [customers, setCustomers] = useState<HcpCustomer[]>();
  const [employees, setEmployees] = useState<HcpOption[]>();
  const [employeeError, setEmployeeError] = useState("");
  const [employeeLoadAttempt, setEmployeeLoadAttempt] = useState(0);
  const [newCustomer, setNewCustomer] = useState(false);
  const [newAddress, setNewAddress] = useState(false);
  const [notifyCustomer, setNotifyCustomer] = useState(false);
  const [enableCustomerNotifications, setEnableCustomerNotifications] = useState(false);
  const [allowMissingPhone, setAllowMissingPhone] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const jobCreatedDialog = useRef<HTMLDialogElement>(null);
  const [serviceSearch, setServiceSearch] = useState("");
  const [serviceLimit, setServiceLimit] = useState(12);
  const [catalog, setCatalog] = useState<PricebookEntry[] | "loading" | "error">();
  const isReview = draft?.status === "review";
  const services = fields.services ?? [];
  const serviceTerms = serviceSearch.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matchingFavorites = favoriteServices.filter(({ name }) =>
    serviceTerms.every((word) => name.toLowerCase().includes(word)));
  const matchingServices = serviceTerms.length && Array.isArray(catalog)
    ? catalog.filter((entry) => {
        const searchable = [entry.name, entry.category, entry.subcategory, entry.brandGroup, entry.description].join(" ").toLowerCase();
        return serviceTerms.every((word) => searchable.includes(word));
      })
    : [];
  const mapAddress = fields.street && fields.city && fields.state
    ? [fields.street, fields.unit, fields.city, fields.state, fields.zip].filter(Boolean).join(", ")
    : fields.address?.trim();
  const verifiedAddress = addressValidation?.status === "verified" && !!mapAddress;
  const hasCustomerChoices = !!customers && customers.length > 1;
  const missingDetails = [
    !fields.customer?.trim() && "Customer name",
    !fields.phone?.trim() && !fields.customerId && !allowMissingPhone && !hasCustomerChoices && "Phone or no callback number",
    (!fields.street?.trim() || !fields.city?.trim() || !fields.state?.trim() ||
      !/^\d{5}(-\d{4})?$/.test(fields.zip?.trim() ?? "")) && "Complete service address",
    addressValidation?.status === "choose" && "Choose a service address",
    hasCustomerChoices && !fields.customerId && "Choose a customer",
    !fields.date && "Visit date",
    (!fields.start || !fields.end) && "Start and end time",
    fields.start && fields.end && fields.end <= fields.start && "End time after start time",
    !fields.employeeId && "Assigned technician",
  ].filter(Boolean);
  const technicians = fields.employeeId
    ? [{ employeeId: fields.employeeId, technician: fields.technician || fields.employeeId }, ...(fields.additionalTechnicians ?? [])]
    : [];
  const technicianOptions = [
    ...(employees ?? []),
    ...technicians.filter(({ employeeId }) => !employees?.some(({ id }) => id === employeeId))
      .map(({ employeeId, technician }) => ({ id: employeeId, label: technician })),
  ];

  useEffect(() => {
    if (!compact) request().then((data) => setRows(data.drafts ?? [])).catch((cause: Error) => setError(cause.message));
    if (!initialDraftId) return;
    let cancelled = false;
    request({ action: "open", id: initialDraftId }).then(({ draft: initial }) => {
      if (!initial || cancelled) return;
      setDraft(initial);
      setFields(initial.fields);
    }).catch((cause: Error) => {
      if (!cancelled) setError(cause.message);
    });
    return () => { cancelled = true; };
  }, [initialDraftId, compact]);

  useEffect(() => {
    if (!isReview) return;
    let cancelled = false;
    request({ action: "employees" })
      .then((data) => {
        if (cancelled) return;
        setEmployees(data.employees ?? []);
        setEmployeeError("");
      })
      .catch((cause: Error) => {
        if (!cancelled) setEmployeeError(cause.message);
      });
    return () => { cancelled = true; };
  }, [isReview, employeeLoadAttempt]);

  function select(next?: Draft) {
    if (!next) return;
    if (next.id !== draft?.id) {
      setServiceSearch("");
      setServiceLimit(12);
      setNotifyCustomer(false);
      setEnableCustomerNotifications(false);
      setAllowMissingPhone(false);
      setAddressValidation(undefined);
      setEditingAddress(false);
      setAddressSuggestionQuery(undefined);
      setShowAddressMap(false);
    }
    setDraft(next);
    setFields(next.fields);
    setTravel(undefined);
  }

  function change(changed: Partial<Fields>) {
    const addressChanged = (["address", "street", "unit", "city", "state", "zip"] as const)
      .some((field) => Object.hasOwn(changed, field));
    if (addressChanged) {
      setAddressValidation(undefined);
      setAddressSuggestionQuery(undefined);
      setShowAddressMap(false);
    }
    const customerDetailsChanged = prepareDraft &&
      (["customer", "phone", "address", "street", "unit", "city", "state", "zip"] as const)
        .some((field) => Object.hasOwn(changed, field));
    if (customerDetailsChanged) setCustomers(undefined);
    if (Object.hasOwn(changed, "customer") || Object.hasOwn(changed, "phone")) setAllowMissingPhone(false);
    setFields({
      ...fields, ...changed,
      ...(prepareDraft && Object.hasOwn(changed, "address") && !Object.hasOwn(changed, "street") &&
        { street: "", unit: "", city: "", state: "", zip: "" }),
      ...(customerDetailsChanged && { customerId: "", addressId: "", intakeReview: "" }),
    });
    setTravel(undefined);
    setError("");
    setNotice("");
  }

  function changeService(index: number, changed: Partial<CallService>) {
    change({ services: services.map((service, position) => position === index ? { ...service, ...changed } : service) });
  }

  async function loadServiceCatalog() {
    if (catalog && catalog !== "error") return;
    setCatalog("loading");
    try {
      const response = await fetch("/api/admin/pricebook");
      if (!response.ok) throw new Error("Pricebook unavailable");
      const { entries } = await response.json() as { entries: PricebookEntry[] };
      setCatalog(entries);
    } catch {
      setCatalog("error");
    }
  }

  async function run(label: string, operation: () => Promise<void>) {
    setBusy(label);
    setError("");
    setNotice("");
    try {
      await operation();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Request failed.");
    } finally {
      if (!compact) {
        try { setRows((await request()).drafts ?? []); } catch { /* Keep the last loaded list. */ }
      }
      setBusy("");
    }
  }

  async function prepareRecordingDraft(processed: Draft) {
    setBusy(recordingStages.prepare);
    try {
      const prepared = await request({
        action: "prepare", id: processed.id, revision: processed.revision, includeTravel: showTravel,
      });
      select(prepared.draft);
      setCustomers(prepared.customers);
      setTravel(prepared.teamTravel);
      showAddressResult(prepared.addressValidation);
      setNotice("Draft ready for dispatcher review.");
    } catch (cause) {
      select((await request({ action: "open", id: processed.id })).draft);
      throw cause;
    }
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const uploadForm = event.currentTarget;
    const input = new FormData(uploadForm);
    const file = input.get("recording");
    if (!(file instanceof File) || !file.size) return;
    if (compact) uploadForm.reset();
    await run(recordingStages.upload, async () => {
      if (file.size > 24_000_000) throw new Error("Choose a recording up to 24 MB.");
      const fingerprint = prepareDraft
        ? Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer())),
          (byte) => byte.toString(16).padStart(2, "0")).join("")
        : undefined;
      const setup = await request({
        action: "upload", name: file.name, size: file.size, callDate: input.get("callDate") ?? undefined, fingerprint,
      });
      if (!setup.draft) throw new Error("Upload could not be initialized.");
      setCustomers(undefined);
      setNewCustomer(false);
      setNewAddress(false);
      select(setup.draft);
      if (setup.alreadyUploaded) {
        uploadForm.reset();
        setNotice("This recording already has a draft. Opened the existing record.");
        if (prepareDraft && setup.draft.status === "review") {
          const result = await request({ action: "validate-address", fields: setup.draft.fields });
          showAddressResult(result.addressValidation);
        }
        return;
      }
      if (!setup.uploadUrl) throw new Error("Upload could not be initialized.");
      const form = new FormData();
      form.set("cacheControl", "0");
      form.set("", new File([file], file.name, { type: setup.type }));
      const result = await fetch(setup.uploadUrl, { method: "PUT", body: form, headers: { "x-upsert": "false" } });
      if (!result.ok && !setup.retryUpload) throw new Error("Upload failed. Choose the recording and try again.");
      uploadForm.reset();
      setBusy(recordingStages.transcribe);
      const processed = (await request({ action: "process", id: setup.draft.id, revision: setup.draft.revision })).draft;
      select(processed);
      if (prepareDraft && processed) await prepareRecordingDraft(processed);
    });
  }

  async function paste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const callDate = new FormData(event.currentTarget).get("callDate");
    await run("Creating draft…", async () => {
      const { draft: created } = await request({ action: "paste", text: pastedText, callDate });
      setCustomers(undefined);
      setNewCustomer(false);
      setNewAddress(false);
      select(created);
      setShowPaste(false);
      setPastedText("");
      setNotice("Draft created. Review the details before approval.");
    });
  }

  async function act(action: string, label: string) {
    if (!draft) return;
    setTravel(undefined);
    await run(label, async () => {
      try {
        const data = await request({
          action, fields, newCustomer, newAddress,
          ...(prepareDraft && action === "approve" ? {
            resolveCustomer: true,
            allowMissingPhone,
            notifyCustomer: notifyCustomer && !allowMissingPhone,
            enableCustomerNotifications: enableCustomerNotifications && !allowMissingPhone,
            selectedCustomerId: customers && customers.length > 1 ? fields.customerId : undefined,
          } : {}),
          includeTravel: showTravel && action === "check", id: draft.id, revision: draft.revision,
        });
        select(data.draft);
        setTravel(data.teamTravel);
        if (data.customers) setCustomers(data.customers);
        if (action === "process" && prepareDraft && data.draft) await prepareRecordingDraft(data.draft);
        if (action === "save") setNotice("Draft saved.");
        if (prepareDraft && action === "approve" && data.draft?.status === "created" && data.draft.job_id) {
          jobCreatedDialog.current?.showModal();
        }
      } catch (cause) {
        if (action === "approve") {
          const current = (await request({ action: "open", id: draft.id }).catch(() => undefined))?.draft;
          if (current) {
            if (current.status !== "review") select(current);
            // Refresh the draft status without restoring saved form values after a failed approval.
            else setDraft(current);
          }
        }
        throw cause;
      }
    });
  }

  function showAddressResult(result?: CallAddressValidation) {
    if (result?.status === "verified") setEditingAddress(false);
    if (result?.status === "verified" && result.normalized) {
      const normalized = result.normalized;
      setFields((current) => ({ ...current, ...normalized }));
    }
    setAddressValidation(result);
    setAddressSuggestionQuery(result?.status === "review" ? result.original : undefined);
  }

  async function checkAddress(addressFields = fields) {
    await run("Checking address…", async () => {
      const result = await request({ action: "validate-address", fields: addressFields });
      showAddressResult(result.addressValidation);
    });
  }

  return (
    <div className="mt-5 space-y-5">
      <form onSubmit={upload} className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-white p-4">
        {compact ? (
          <div className="flex w-full flex-wrap items-center gap-3">
            <input ref={recordingInput} hidden type="file" name="recording" accept=".mp3,.m4a,.mp4,.wav,.webm,.ogg"
              onChange={(event) => {
                if (event.currentTarget.files?.length) event.currentTarget.form?.requestSubmit();
              }} />
            <button type="button" disabled={!!busy} className={primaryClass} onClick={() => recordingInput.current?.click()}>
              Choose recording
            </button>
            <span className="text-sm text-muted">Housecall Pro audio up to 24 MB</span>
          </div>
        ) : <>
        <label className="flex-1 text-sm font-bold">
          Recording downloaded from Housecall Pro
          <input type="file" name="recording" accept=".mp3,.m4a,.mp4,.wav,.webm,.ogg" required className={inputClass} />
          <span className="font-normal text-muted">Audio up to 24 MB</span>
        </label>
        <button type="submit" disabled={!!busy} className={primaryClass}>Upload and transcribe</button>
        </>}
        {!compact && (
          <>
            <button type="button" disabled={!!busy} className={buttonClass} aria-expanded={showPaste}
              aria-controls="paste-chatgpt" onClick={() => setShowPaste(!showPaste)}>Paste from ChatGPT</button>
            <label className="w-full text-sm font-bold">
              Call date (Charlotte time, optional for older recordings)
              <input type="date" name="callDate" disabled={!!busy} className={inputClass + " sm:max-w-56"} />
              <span className="block font-normal text-muted">Defaults to today in Charlotte. Enter the original call date for an older recording.</span>
            </label>
          </>
        )}
      </form>
      {!compact && showPaste && (
        <form id="paste-chatgpt" onSubmit={paste} className="space-y-3 rounded-xl border border-border bg-white p-4">
          <label className="block text-sm font-bold">
            Call date (ET, optional)
            <input type="date" name="callDate" disabled={!!busy} className={inputClass + " sm:max-w-56"} />
          </label>
          <label className="block text-sm font-bold">
            ChatGPT response or transcript
            <textarea className={inputClass} rows={7} maxLength={100_000} required disabled={!!busy}
              value={pastedText} onChange={(event) => setPastedText(event.target.value)} />
          </label>
          <p className="text-sm text-muted">Paste the complete response. A plain transcript is saved for review. Use the prompt below to also fill the draft fields.</p>
          <details className="text-sm">
            <summary className="cursor-pointer font-bold text-primary">Prompt for ChatGPT</summary>
            <p className="my-2">{chatGptPrompt}</p>
            <button type="button" className={buttonClass} disabled={!!busy} onClick={async () => {
              try {
                await navigator.clipboard.writeText(chatGptPrompt);
                setNotice("Prompt copied.");
              } catch {
                setError("Could not copy automatically. Select and copy the prompt above.");
              }
            }}>Copy prompt</button>
          </details>
          <button type="submit" disabled={!!busy || !pastedText.trim()} className={primaryClass}>Create draft</button>
        </form>
      )}
      <div aria-live="polite" className="space-y-2 text-sm">
        {processingRecording ? (
          <div className="grid justify-items-center gap-4 rounded-xl border border-border bg-white px-4 py-8 text-center">
            <div className="relative grid size-20 place-items-center" aria-hidden="true">
              <div className="absolute inset-0 rounded-full border-2 border-primary/15 border-t-primary motion-safe:animate-spin" />
              <Image src="/logo.jpg" alt="" width={56} height={56} className="size-14 rounded-full object-cover" />
            </div>
            <p className="font-bold text-primary">{busy}</p>
          </div>
        ) : busy && <p>{busy}</p>}
        {error && <p className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
        {notice && <p className="rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}
      </div>

      {draft && !processingRecording && (
        <section className="space-y-4 rounded-xl border border-border bg-white p-4">
          <h2 className="text-lg font-bold text-primary">{draft.recording_name}</h2>
          <p className="text-sm">{statuses[draft.status]}{draft.job_id && " · " + draft.job_id}</p>
          {isReview && prepareDraft && missingDetails.length > 0 && (
            <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
              <p className="font-bold">Needs your review</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {missingDetails.map((detail) => <li key={String(detail)}>{detail}</li>)}
              </ul>
            </div>
          )}
          {draft.status === "review" && fields.intakeReview &&
            <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{fields.intakeReview}</p>}
          {draft.status === "review" && !fields.phone && fields.phoneLastFour &&
            <p className="text-sm text-muted">The call confirmed only the last four phone digits ({fields.phoneLastFour}).</p>}
          {draft.status === "sending" && <p className="rounded-lg bg-amber-50 p-3 text-sm">
            {draft.job_id
              ? `Housecall Pro job ${draft.job_id} already exists. Verify its schedule before taking further action.`
              : `Check Housecall Pro for a job with the note “DAPL call draft ${draft.id}”.`}
            {" This draft is locked to prevent a duplicate."}
          </p>}
          {draft.audio_type !== "text/plain" && <audio controls preload="none" src={endpoint + "?audio=" + draft.id} className="w-full max-w-md" />}
          {draft.transcript && <details key={draft.id} className="text-sm"><summary className="cursor-pointer font-bold">Transcript</summary><p className="mt-2 whitespace-pre-wrap">{draft.transcript}</p></details>}
          {draft.status === "uploaded" && <button className={buttonClass} disabled={!!busy} onClick={() => act("process", recordingStages.transcribe)}>Transcribe recording</button>}
          {draft.status !== "uploaded" && (
            <fieldset disabled={!!busy || draft.status !== "review"} className="grid gap-3 sm:grid-cols-2">
              {editFields.map(({ key, label, type }) => {
                if (key === "address" && isReview && prepareDraft) return null;
                if (type === "time") {
                  const options = prepareDraft ? dispatchVisitTimeOptions : visitTimeOptions;
                  const optionValues = prepareDraft ? dispatchVisitTimeValues : visitTimeValues;
                  const value = fields[key] ?? "";
                  return (
                    <label key={key} className="text-sm font-bold">{label}
                      <select value={value} className={inputClass}
                        onChange={(event) => change({ [key]: event.target.value })}>
                        <option value="">Select a time</option>
                        {value && !optionValues.has(value) && (
                          <option value={value} disabled>
                            {formatVisitTime(value)}{isReview && (prepareDraft
                              ? " — select a 15-minute time from 7:00 AM to 8:00 PM"
                              : " — select a 15-minute time")}
                          </option>
                        )}
                        {options.map((option) => (
                          <option key={option} value={option}>{formatVisitTime(option)}</option>
                        ))}
                      </select>
                    </label>
                  );
                }
                const props = {
                  value: fields[key] ?? "", className: inputClass, maxLength: 3000,
                  onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change({ [key]: event.target.value }),
                };
                return <label key={key} className="text-sm font-bold">{label}
                  {type === "textarea" ? <textarea {...props} rows={3} /> : <input {...props} type={type ?? "text"} />}
                </label>;
              })}
              {isReview ? (
                <div className="space-y-2">
                  <fieldset className="rounded-lg border border-border p-2">
                    <legend className="px-1 text-sm font-bold">Assigned technicians</legend>
                    {technicianOptions.length > 0 ? (
                      <div className="max-h-40 space-y-1 overflow-y-auto">
                        {technicianOptions.map(({ id, label }) => {
                          const selected = technicians.some(({ employeeId }) => employeeId === id);
                          return <label key={id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-slate-50">
                            <input type="checkbox" checked={selected} onChange={() => {
                              const [first, ...additionalTechnicians] = selected
                                ? technicians.filter(({ employeeId }) => employeeId !== id)
                                : [...technicians, { employeeId: id, technician: label }];
                              change({ employeeId: first?.employeeId ?? "", technician: first?.technician ?? "", additionalTechnicians });
                            }} />
                            {label}
                          </label>;
                        })}
                      </div>
                    ) : !employeeError && (
                      <p className="px-2 text-sm text-muted">{employees ? "No active technicians" : "Loading technicians…"}</p>
                    )}
                  </fieldset>
                  {employeeError && (
                    <div role="status" className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-red-800">{employeeError}</span>
                      <button type="button" className={buttonClass} onClick={() => {
                        setEmployeeError("");
                        setEmployeeLoadAttempt((attempt) => attempt + 1);
                      }}>Retry</button>
                    </div>
                  )}
                  {technicians.length > 0 && <details className="text-sm">
                    <summary className="cursor-pointer text-muted">DAPL schedule names</summary>
                    {technicians.map(({ employeeId, technician }, index) => (
                      <label key={employeeId} className="mt-2 block text-sm font-bold">
                        {technicianOptions.find(({ id }) => id === employeeId)?.label ?? employeeId}
                        <input className={inputClass} value={index === 0 ? fields.technician ?? "" : technician}
                          onChange={(event) => {
                            const name = event.target.value;
                            if (index === 0) change({ technician: name });
                            else change({ additionalTechnicians: technicians.slice(1).map((assigned) =>
                              assigned.employeeId === employeeId ? { ...assigned, technician: name } : assigned) });
                          }} />
                      </label>
                    ))}
                  </details>}
                </div>
              ) : fields.technician && (
                <label className="text-sm font-bold">Assigned technicians
                  <input className={inputClass} value={technicians.map(({ technician }) => technician).join(", ") || fields.technician} readOnly />
                </label>
              )}
            </fieldset>
          )}
          {isReview && prepareDraft && (
            <fieldset disabled={!!busy} className="space-y-3 rounded-lg border border-border p-3">
              <legend className="px-1 text-sm font-bold">Housecall Pro customer</legend>
              {verifiedAddress && !editingAddress ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-sm" title={mapAddress}>
                    <span role="img" aria-label="Address verified by Google" className="mr-2 font-bold text-green-800">✓</span>
                    {mapAddress}
                  </p>
                  <button type="button" className={`${buttonClass} shrink-0`} onClick={() => setEditingAddress(true)}>
                    Edit address
                  </button>
                </div>
              ) : <DispatchAddressInput key={draft.id} className={inputClass} apiKey={mapsApiKey}
                value={fields.address ?? ""} retryQuery={addressSuggestionQuery}
                onChange={(address) => change({ address })} onSelect={(address) => {
                  change(address);
                  void checkAddress({ ...fields, ...address });
                }} />}
              {customers && customers.length > 1 ? (
                <label className="block text-sm font-bold">Choose the matching customer
                  <select className={inputClass} value={fields.customerId ?? ""}
                    onChange={(event) => change({ customerId: event.target.value, addressId: "", intakeReview: "" })}>
                    <option value="">Select a customer</option>
                    {customers.map(({ id, label, addresses }) => (
                      <option key={id} value={id}>{[label, addresses[0]?.label].filter(Boolean).join(" · ")}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="text-sm text-muted">{fields.customerId
                  ? `Existing customer · ${fields.customer}`
                  : "If no existing customer matches, a new customer will be created on approval."}</p>
              )}
              {(!verifiedAddress || editingAddress) && (!fields.addressId || editingAddress) && <div className="grid gap-2 sm:grid-cols-2">
                {addressFields.map(([key, label]) => (
                  <label key={key} className="text-sm font-bold">{label}
                    <input className={inputClass} value={fields[key] ?? ""} onChange={(event) => change({ [key]: event.target.value })} />
                  </label>
                ))}
              </div>}
            </fieldset>
          )}
          {isReview && prepareDraft && addressValidation && addressValidation.status !== "verified" && (
            <div role="status" className="space-y-2 rounded-lg border border-border p-3 text-sm">
              {addressValidation.status === "kept" && <p>Entered address selected by dispatcher.</p>}
              {addressValidation.status === "review" && <p className="text-amber-900">{addressValidation.message}</p>}
              {addressValidation.status === "choose" && (() => {
                const { original, suggestion, suggestionVerified } = addressValidation;
                return (
                  <>
                    <p className="font-bold">Choose the service address before approval</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="space-y-2 rounded-lg bg-slate-50 p-3">
                        <p className="font-bold">Entered address</p>
                        <p>{original}</p>
                        <button className={buttonClass} type="button" disabled={!!busy}
                          onClick={() => setAddressValidation({ status: "kept" })}>Keep entered address</button>
                      </div>
                      <div className="space-y-2 rounded-lg bg-slate-50 p-3">
                        <p className="font-bold">Google suggestion</p>
                        <p>{suggestion.address || [suggestion.street, suggestion.unit, suggestion.city, suggestion.state, suggestion.zip].filter(Boolean).join(", ")}</p>
                        <button className={buttonClass} type="button" disabled={!!busy} onClick={() => {
                          change(suggestion);
                          setEditingAddress(false);
                          setAddressValidation(suggestionVerified
                            ? { status: "verified", original: suggestion.address }
                            : { status: "review", message: "Google suggestion selected. Review the address before approval." });
                        }}>Use Google address</button>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}
          {isReview && !prepareDraft && (
            <fieldset disabled={!!busy} className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
              <legend className="px-1 text-sm font-bold">Housecall Pro records</legend>
              <div className="space-y-2">
                <button className={buttonClass} type="button" onClick={() => run("Searching Housecall Pro…", async () => {
                  setCustomers((await request({ action: "customers", search: fields.phone || fields.customer })).customers ?? []);
                })}>Find customer by phone or name</button>
                {customers?.length === 0 && <p className="text-sm text-muted">No matching customers.</p>}
                <label className="block text-sm font-bold">Customer record
                  <select className={inputClass} value={fields.customerId ?? ""} onChange={(event) => {
                    setNewCustomer(false);
                    setNewAddress(false);
                    change({ customerId: event.target.value, addressId: "" });
                  }}>
                    <option value="">Select a customer</option>
                    {fields.customerId && !customers?.some(({ id }) => id === fields.customerId) &&
                      <option value={fields.customerId}>{fields.customer || fields.customerId}</option>}
                    {customers?.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
                {!fields.customerId && <label className="flex gap-2 text-sm"><input type="checkbox" checked={newCustomer} onChange={(event) => setNewCustomer(event.target.checked)} /> Create a new customer and address on approval</label>}
              </div>
              {fields.customerId && <div className="space-y-2">
                <label className="block text-sm font-bold">Service address record
                  <select className={inputClass} value={fields.addressId ?? ""} onChange={(event) => {
                    setNewAddress(false);
                    change({ addressId: event.target.value });
                  }}>
                    <option value="">Select an address</option>
                    {fields.addressId && !customers?.find(({ id }) => id === fields.customerId)?.addresses.some(({ id }) => id === fields.addressId) &&
                      <option value={fields.addressId}>{fields.address || fields.addressId}</option>}
                    {customers?.find(({ id }) => id === fields.customerId)?.addresses.map(({ id, label }) =>
                      <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
                {!fields.addressId && <label className="flex gap-2 text-sm"><input type="checkbox" checked={newAddress} onChange={(event) => setNewAddress(event.target.checked)} /> Add a new service address on approval</label>}
              </div>}
              {((newCustomer && !fields.customerId) || (newAddress && !fields.addressId)) &&
                <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
                  {addressFields.map(([key, label]) => <label key={key} className="text-sm font-bold">{label}
                    <input className={inputClass} value={fields[key] ?? ""} onChange={(event) => change({ [key]: event.target.value })} />
                  </label>)}
                </div>}
            </fieldset>
          )}
          {travel?.map(({ employeeId, technician, estimate }) => (
            <div key={employeeId} role="status" className="space-y-1 rounded-lg border border-border bg-slate-50 p-3 text-sm">
              <p className="font-bold">{technician} · Drive and arrival estimate</p>
              {"unavailable" in estimate ? <p>{estimate.unavailable}</p> : (
                <>
                  <p className={estimate.timing === "by-start" ? "font-bold text-green-800" : "font-bold text-amber-900"}>
                    {estimate.timing === "by-start" ? "Expected by the start of the window" :
                      estimate.timing === "within-window" ? "Expected after the start, within the window" : "Expected after the window ends"}
                  </p>
                  <p>{estimate.from} · Scheduled departure {travelTime.format(new Date(estimate.departure))} ET · {estimate.minutes} min drive</p>
                  <p>Estimated arrival <strong>{travelTime.format(new Date(estimate.arrival))} ET</strong></p>
                  <p className="text-muted">Assumes the technician leaves when the previous job is scheduled to end. Routing by Google Maps.</p>
                </>
              )}
            </div>
          ))}
          {prepareDraft && (isReview || services.length > 0) && (
            <fieldset disabled={!!busy || !isReview} className="space-y-3 rounded-lg border border-border p-3">
              <legend className="px-1 text-sm font-bold">Services</legend>
              {isReview && <>
                <details className="rounded-lg border border-border bg-white p-3"
                  onToggle={(event) => { if (event.currentTarget.open) void loadServiceCatalog(); }}>
                  <summary className="cursor-pointer text-sm font-bold text-primary">Add from Pricebook</summary>
                  <div className="mt-3 space-y-3">
                    <label className="block text-sm font-bold">Search services
                      <input type="search" className={inputClass} value={serviceSearch}
                        onChange={(event) => { setServiceSearch(event.target.value); setServiceLimit(12); }} />
                    </label>
                    {matchingFavorites.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-muted">Favorites</p>
                        {matchingFavorites.map((service) => (
                          <button key={service.name} type="button" className={`${buttonClass} flex w-full justify-between gap-3 text-left`}
                            onClick={() => change({ services: [...services, service] })}>
                            <span>{service.name}</span><span>${service.price}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {serviceTerms.length > 0 && (
                      <div className="space-y-2">
                        {catalog === "loading" && <p role="status" className="text-sm text-muted">Loading Pricebook…</p>}
                        {catalog === "error" && <button type="button" className={buttonClass} onClick={() => void loadServiceCatalog()}>
                          Retry loading Pricebook
                        </button>}
                        {Array.isArray(catalog) && matchingServices.length === 0 && matchingFavorites.length === 0 &&
                          <p className="text-sm text-muted">No matching services.</p>}
                        {matchingServices.slice(0, serviceLimit).map((entry) => (
                          <button key={entry.id} type="button" className={`${buttonClass} flex w-full justify-between gap-3 text-left`}
                            onClick={() => change({ services: [...services, {
                              ...emptyService,
                              name: entry.name,
                              description: entry.description,
                              price: entry.price.replace(/[$,]/g, ""),
                              taxable: entry.taxable,
                            }] })}>
                            <span>{entry.name}<span className="block text-xs font-normal text-muted">
                              {[entry.category, entry.brandGroup].filter(Boolean).join(" · ")}
                            </span></span>
                            <span>{entry.price}</span>
                          </button>
                        ))}
                        {matchingServices.length > serviceLimit && <button type="button" className={buttonClass}
                          onClick={() => setServiceLimit(serviceLimit + 12)}>Show more</button>}
                      </div>
                    )}
                  </div>
                </details>
                <button type="button" className={buttonClass} onClick={() => change({ services: [...services, emptyService] })}>
                  Add custom service
                </button>
              </>}
              {services.map((service, index) => (
                <fieldset key={index} className="space-y-2 rounded-lg border border-border p-3">
                  <legend className="px-1 text-xs font-bold">Service {index + 1}</legend>
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_9rem]">
                    <label className="text-sm font-bold">Service name
                      <input className={inputClass} maxLength={200} value={service.name}
                        onChange={(event) => changeService(index, { name: event.target.value })} />
                    </label>
                    <label className="text-sm font-bold">Quantity
                      <input className={inputClass} inputMode="decimal" value={service.quantity}
                        onChange={(event) => changeService(index, { quantity: event.target.value })} />
                    </label>
                    <label className="text-sm font-bold">Unit price ($)
                      <input className={inputClass} inputMode="decimal" value={service.price}
                        onChange={(event) => changeService(index, { price: event.target.value })} />
                    </label>
                  </div>
                  <label className="block text-sm font-bold">Description
                    <textarea className={inputClass} maxLength={3000} rows={2} value={service.description}
                      onChange={(event) => changeService(index, { description: event.target.value })} />
                  </label>
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={service.taxable}
                        onChange={(event) => changeService(index, { taxable: event.target.checked })} />
                      Taxable
                    </label>
                    {isReview && <button type="button" className={buttonClass} aria-label={`Remove service ${index + 1}`}
                      onClick={() => change({ services: services.filter((_, position) => position !== index) })}>Remove</button>}
                  </div>
                </fieldset>
              ))}
            </fieldset>
          )}
          {draft.status === "review" && prepareDraft && (
            <fieldset className="space-y-2 rounded-lg border border-border p-3">
              <legend className="px-1 text-sm font-bold">Customer notifications</legend>
              {!fields.phone?.trim() && !fields.customerId && (
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-0.5" checked={allowMissingPhone} disabled={!!busy}
                    onChange={(event) => setAllowMissingPhone(event.target.checked)} />
                  <span>No callback number available</span>
                </label>
              )}
              {!fields.customerId && <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5" checked={enableCustomerNotifications && !allowMissingPhone}
                  disabled={!!busy || allowMissingPhone} onChange={(event) => setEnableCustomerNotifications(event.target.checked)} />
                <span>Profile notifications</span>
              </label>}
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5" checked={notifyCustomer && !allowMissingPhone} disabled={!!busy || allowMissingPhone}
                  onChange={(event) => setNotifyCustomer(event.target.checked)} />
                <span>Send visit confirmation</span>
              </label>
            </fieldset>
          )}
          {isReview && showAddressMap && mapAddress && <AddressMapPreview key={mapAddress} address={mapAddress} apiKey={mapsApiKey} />}
          {draft.status === "review" && <div className={prepareDraft
            ? "sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-t border-border bg-white py-3"
            : "flex flex-wrap gap-2"}>
            <button className={buttonClass} disabled={!!busy} onClick={() => act("save", "Saving…")}>Save draft</button>
            {prepareDraft && <button type="button" className={buttonClass} disabled={!!busy || !mapAddress}
              onClick={() => void checkAddress()}>Check address</button>}
            {mapAddress && <button type="button" className={buttonClass} aria-expanded={showAddressMap}
              aria-controls={showAddressMap ? "call-address-map" : undefined} onClick={() => setShowAddressMap((open) => !open)}>
              {showAddressMap ? "Hide address map" : "View address on map"}
            </button>}
            {showTravel && <button className={buttonClass} disabled={!!busy}
              onClick={() => act("check", "Estimating travel…")}>Estimate drive time</button>}
            <button className={prepareDraft ? `${primaryClass} w-full sm:ml-auto sm:w-auto` : primaryClass}
              disabled={!!busy || addressValidation?.status === "choose"} onClick={() => act("approve", "Creating job…")}>
              Approve and create job
            </button>
          </div>}
        </section>
      )}
      {prepareDraft && (
        <dialog ref={jobCreatedDialog} aria-labelledby="dispatch-job-created-title"
          aria-describedby="dispatch-job-created-details"
          className="fixed inset-0 m-auto w-[calc(100%-1.5rem)] max-w-sm rounded-2xl border border-border bg-white p-6 text-foreground shadow-xl backdrop:bg-black/50">
          <h2 id="dispatch-job-created-title" className="text-lg font-bold text-primary">Job created</h2>
          <p id="dispatch-job-created-details" className="mt-2 break-all text-sm text-muted">
            The job was created in Housecall Pro.{draft?.job_id && <> Job ID: {draft.job_id}</>}
          </p>
          <div className="mt-5 flex justify-end">
            <button type="button" autoFocus className={primaryClass} onClick={() => jobCreatedDialog.current?.close()}>
              Done
            </button>
          </div>
        </dialog>
      )}
      {!compact && <section className="rounded-xl border border-border bg-white p-4">
        <h2 className="font-bold text-primary">Recent call drafts</h2>
        {!rows.length && <p className="mt-2 text-sm text-muted">No call drafts.</p>}
        <ul className="mt-2 divide-y divide-border">
          {rows.map((row) => (
            <li key={row.id}>
              <button disabled={!!busy} className="flex w-full flex-wrap justify-between gap-2 py-3 text-left text-sm disabled:opacity-50"
                onClick={() => run("Loading draft…", async () => {
                  const data = await request({ action: "open", id: row.id });
                  setCustomers(undefined);
                  setNewCustomer(false);
                  setNewAddress(false);
                  select(data.draft);
                })}>
                <span className="font-bold text-primary">{row.fields.customer || row.recording_name}</span>
                <span>{statuses[row.status]}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>}
    </div>
  );
}
