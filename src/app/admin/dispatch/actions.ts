"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import {
  createManualDispatchJob,
  deleteManualDispatchJob,
  updateManualDispatchJob,
} from "@/lib/supabase-dispatch-jobs";
import {
  createDispatchNote,
  deleteDispatchNote,
  updateDispatchNote,
} from "@/lib/supabase-dispatch-notes";

function getDate(value: FormDataEntryValue | null) {
  const date = String(value || "").trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Choose a valid service date.");
  }

  return date;
}

function getId(value: FormDataEntryValue | null) {
  const id = String(value || "").trim();

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    throw new Error("Choose a valid manual dispatch appointment.");
  }

  return id;
}

function getRedirect(serviceDate: string, technician: string) {
  return `/admin/dispatch?date=${encodeURIComponent(serviceDate)}&tech=${encodeURIComponent(technician)}`;
}

function getNoteId(value: FormDataEntryValue | null) {
  const id = String(value || "").trim();

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    throw new Error("Choose a valid dispatch note.");
  }

  return id;
}

function getNoteInput(formData: FormData) {
  return {
    serviceDate: getDate(formData.get("serviceDate")),
    technician: String(formData.get("technician") || "").trim(),
    note: String(formData.get("note") || ""),
    priority: String(formData.get("priority") || "normal"),
  };
}

function getSelectedTechnicians(formData: FormData) {
  return Array.from(new Set(formData.getAll("selectedTechnician").map((value) => String(value).trim()).filter(Boolean)));
}

function getNoteRedirect(serviceDate: string, selectedTechnicians: string[]) {
  const params = new URLSearchParams({ date: serviceDate });

  selectedTechnicians.forEach((technician) => params.append("tech", technician));

  return `/admin/dispatch?${params.toString()}`;
}

export async function createManualDispatchJobAction(formData: FormData) {
  const permissions = await getCurrentAdminPermissions();

  if (!permissions.user) {
    redirect("/admin/leads/login");
  }

  const serviceDate = getDate(formData.get("serviceDate"));
  const technician = String(formData.get("assignedTechnician") || "").trim();

  await createManualDispatchJob({
    name: "Bozman Fix",
    serviceAddress: String(formData.get("serviceAddress") || ""),
    serviceDate,
    scheduledStart: String(formData.get("scheduledStart") || ""),
    scheduledEnd: String(formData.get("scheduledEnd") || ""),
    assignedTechnician: technician,
  });

  revalidatePath("/admin/dispatch");
  redirect(getRedirect(serviceDate, technician));
}

export async function updateManualDispatchJobAction(formData: FormData) {
  const permissions = await getCurrentAdminPermissions();

  if (!permissions.user) {
    redirect("/admin/leads/login");
  }

  const id = getId(formData.get("id"));
  const serviceDate = getDate(formData.get("serviceDate"));
  const technician = String(formData.get("assignedTechnician") || "").trim();

  await updateManualDispatchJob(id, {
    name: "Bozman Fix",
    serviceAddress: String(formData.get("serviceAddress") || ""),
    serviceDate,
    scheduledStart: String(formData.get("scheduledStart") || ""),
    scheduledEnd: String(formData.get("scheduledEnd") || ""),
    assignedTechnician: technician,
  });

  revalidatePath("/admin/dispatch");
  redirect(getRedirect(serviceDate, technician));
}

export async function deleteManualDispatchJobAction(formData: FormData) {
  const permissions = await getCurrentAdminPermissions();

  if (!permissions.user) {
    redirect("/admin/leads/login");
  }

  const id = getId(formData.get("id"));
  const serviceDate = getDate(formData.get("serviceDate"));
  const technician = String(formData.get("assignedTechnician") || "").trim();

  await deleteManualDispatchJob(id);
  revalidatePath("/admin/dispatch");
  redirect(getRedirect(serviceDate, technician));
}

export async function createDispatchNoteAction(formData: FormData) {
  const permissions = await getCurrentAdminPermissions();

  if (!permissions.user) {
    redirect("/admin/leads/login");
  }

  const input = getNoteInput(formData);
  await createDispatchNote({ ...input, createdBy: permissions.user.name });
  revalidatePath("/admin/dispatch");
  redirect(getNoteRedirect(input.serviceDate, getSelectedTechnicians(formData)));
}

export async function updateDispatchNoteAction(formData: FormData) {
  const permissions = await getCurrentAdminPermissions();

  if (!permissions.user) {
    redirect("/admin/leads/login");
  }

  const input = getNoteInput(formData);
  await updateDispatchNote(getNoteId(formData.get("id")), input);
  revalidatePath("/admin/dispatch");
  redirect(getNoteRedirect(input.serviceDate, getSelectedTechnicians(formData)));
}

export async function deleteDispatchNoteAction(formData: FormData) {
  const permissions = await getCurrentAdminPermissions();

  if (!permissions.user) {
    redirect("/admin/leads/login");
  }

  const serviceDate = getDate(formData.get("serviceDate"));
  const technician = String(formData.get("technician") || "").trim();
  await deleteDispatchNote(getNoteId(formData.get("id")));
  revalidatePath("/admin/dispatch");
  redirect(getNoteRedirect(serviceDate, getSelectedTechnicians(formData)));
}
