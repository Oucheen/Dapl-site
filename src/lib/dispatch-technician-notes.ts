import type { Fields } from "./housecall-voice";

// Build the preview and the HCP payload from the same dispatcher-edited values.
export function technicianNotes(fields: Partial<Fields>) {
  return [
    fields.appliance?.trim() && "Equipment: " + fields.appliance.trim(),
    fields.model?.trim() && "Brand / model: " + fields.model.trim(),
    fields.problem?.trim() && "Issue: " + fields.problem.trim(),
    fields.notes?.trim(),
  ].filter(Boolean).join("\n");
}
