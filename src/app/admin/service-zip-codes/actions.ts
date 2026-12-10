"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import {
  addServiceZipCode,
  deleteServiceZipCode,
  listServiceZipCodes,
  normalizeServiceZipCode,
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

type ZipLookupResponse = {
  places?: Array<{
    "place name"?: string;
    state?: string;
    "state abbreviation"?: string;
  }>;
};

async function lookupZipLabel(zipCode: string) {
  try {
    const response = await fetch(`https://api.zippopotam.us/us/${zipCode}`, {
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as ZipLookupResponse;
    const place = data.places?.[0];
    const city = place?.["place name"]?.trim();
    const state = place?.["state abbreviation"]?.trim() || place?.state?.trim();

    if (!city) {
      return null;
    }

    return state ? `${city}, ${state}` : city;
  } catch {
    return null;
  }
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

export async function addServiceZipCodesBulkAction(formData: FormData) {
  await requireServiceZipAdmin();

  const rawValue = String(formData.get("zipCodes") || "");
  const tokens = rawValue
    .split(/[\s,;]+/)
    .map((value) => value.trim())
    .filter(Boolean);
  const validZipCodes = Array.from(
    new Set(
      tokens
        .filter((value) => /^\d{5}(?:-\d{4})?$/.test(value))
        .map((value) => normalizeServiceZipCode(value)),
    ),
  );

  if (!validZipCodes.length) {
    redirectWithError("bulk_empty");
  }

  try {
    const current = await listServiceZipCodes(1000);

    if (!current.ready) {
      redirectWithError("table_not_ready");
    }

    const existing = new Set(current.zipCodes.map((zipCode) => zipCode.zip_code));
    let added = 0;
    let skipped = tokens.filter((value) => !/^\d{5}(?:-\d{4})?$/.test(value)).length;

    for (const zipCode of validZipCodes) {
      if (existing.has(zipCode)) {
        skipped += 1;
        continue;
      }

      await addServiceZipCode({
        zipCode,
        label: await lookupZipLabel(zipCode),
        isActive: true,
      });
      existing.add(zipCode);
      added += 1;
    }

    revalidatePath("/admin/service-zip-codes");
    revalidatePath("/admin/dispatch");
    redirect(`/admin/service-zip-codes?notice=bulk_added&added=${added}&skipped=${skipped}`);
  } catch (error) {
    redirectWithError(error instanceof Error && error.message.includes("table") ? "table_not_ready" : "save_failed");
  }
}
