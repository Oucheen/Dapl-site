"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import {
  addDispatchTechnician,
  deleteDispatchTechnician,
  updateDispatchTechnician,
} from "@/lib/supabase-dispatch-technicians";

async function requireOwner() {
  const permissions = await getCurrentAdminPermissions();

  if (!permissions.user) {
    redirect("/admin/leads/login");
  }

  if (permissions.user.role !== "owner") {
    redirect("/admin?notice=dispatch_technicians_permission_denied");
  }
}

function redirectWithError(error: string) {
  redirect(`/admin/dispatch/technicians?error=${encodeURIComponent(error)}`);
}

function getName(formData: FormData) {
  const name = String(formData.get("name") || "").trim();

  if (!name) {
    redirectWithError("name_required");
  }

  return name;
}

function getIsActive(formData: FormData) {
  return String(formData.get("isActive") || "") === "on";
}

export async function addDispatchTechnicianAction(formData: FormData) {
  await requireOwner();

  try {
    await addDispatchTechnician({ name: getName(formData), isActive: true });
  } catch (error) {
    redirectWithError(error instanceof Error ? error.message : "Could not add technician.");
  }

  revalidatePath("/admin/dispatch");
  revalidatePath("/admin/dispatch/technicians");
  redirect("/admin/dispatch/technicians?notice=added");
}

export async function updateDispatchTechnicianAction(formData: FormData) {
  await requireOwner();

  try {
    await updateDispatchTechnician(String(formData.get("id") || ""), {
      name: getName(formData),
      isActive: getIsActive(formData),
    });
  } catch (error) {
    redirectWithError(error instanceof Error ? error.message : "Could not update technician.");
  }

  revalidatePath("/admin/dispatch");
  revalidatePath("/admin/dispatch/technicians");
  redirect("/admin/dispatch/technicians?notice=updated");
}

export async function deleteDispatchTechnicianAction(formData: FormData) {
  await requireOwner();

  try {
    await deleteDispatchTechnician(String(formData.get("id") || ""));
  } catch (error) {
    redirectWithError(error instanceof Error ? error.message : "Could not remove technician.");
  }

  revalidatePath("/admin/dispatch");
  revalidatePath("/admin/dispatch/technicians");
  redirect("/admin/dispatch/technicians?notice=deleted");
}
