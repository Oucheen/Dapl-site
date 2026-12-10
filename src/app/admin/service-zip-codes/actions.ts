"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import {
  addServiceZipCode,
  deleteServiceZipCode,
  updateServiceZipCode,
} from "@/lib/supabase-service-zip-codes";

async function requireServiceZipAdmin() {
  const permissions = await getCurrentAdminPermissions();

  if (!permissions.user) {
    redirect("/admin/leads/login");
  }

  if (permissions.user.role !== "owner") {
    redirect("/admin?notice=service_zip_permission_denied");
  }
}

function redirectWithError(error: string) {
  redirect(`/admin/service-zip-codes?error=${encodeURIComponent(error)}`);
}

function getZipInput(formData: FormData, isActive: boolean) {
  const zipCode = String(formData.get("zipCode") || "").trim();

  if (!/^\d{5}(?:-\d{4})?$/.test(zipCode)) {
    redirectWithError("zip_invalid");
  }

  return {
    zipCode,
    label: String(formData.get("label") || ""),
    isActive,
  };
}

function getIsActive(value: FormDataEntryValue | null) {
  return String(value || "") === "on";
}

export async function addServiceZipCodeAction(formData: FormData) {
  await requireServiceZipAdmin();

  try {
    await addServiceZipCode(getZipInput(formData, true));
  } catch (error) {
    redirectWithError(error instanceof Error && error.message.includes("duplicate") ? "zip_duplicate" : "save_failed");
  }

  revalidatePath("/admin/service-zip-codes");
  revalidatePath("/admin/dispatch");
  redirect("/admin/service-zip-codes?notice=added");
}

export async function updateServiceZipCodeAction(formData: FormData) {
  await requireServiceZipAdmin();

  const id = String(formData.get("id") || "");

  try {
    await updateServiceZipCode(id, getZipInput(formData, getIsActive(formData.get("isActive"))));
  } catch (error) {
    redirectWithError(error instanceof Error && error.message.includes("duplicate") ? "zip_duplicate" : "save_failed");
  }

  revalidatePath("/admin/service-zip-codes");
  revalidatePath("/admin/dispatch");
  redirect("/admin/service-zip-codes?notice=updated");
}

export async function deleteServiceZipCodeAction(formData: FormData) {
  await requireServiceZipAdmin();

  try {
    await deleteServiceZipCode(String(formData.get("id") || ""));
  } catch {
    redirectWithError("delete_failed");
  }

  revalidatePath("/admin/service-zip-codes");
  revalidatePath("/admin/dispatch");
  redirect("/admin/service-zip-codes?notice=deleted");
}
