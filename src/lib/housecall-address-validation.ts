import type { Fields } from "@/lib/housecall-voice";

type AddressFields = Pick<Fields, "address" | "street" | "unit" | "city" | "state" | "zip">;

export type CallAddressValidation =
  | { status: "verified"; original: string }
  | { status: "choose"; original: string; suggestion: AddressFields; suggestionVerified: boolean }
  | { status: "review"; message: string };

export function callAddressLabel(fields: Partial<AddressFields>) {
  return fields.street && fields.city && fields.state
    ? [fields.street, fields.unit, fields.city, fields.state, fields.zip].filter(Boolean).join(", ")
    : fields.address?.trim() || [fields.street, fields.unit, fields.city, fields.state, fields.zip].filter(Boolean).join(", ");
}

export async function validateCallAddress(fields: Fields): Promise<CallAddressValidation> {
  const original = callAddressLabel(fields);
  if (!original) return { status: "review", message: "Enter the service address first." };
  const key = process.env.GOOGLE_MAPS_ADDRESS_VALIDATION_API_KEY?.trim();
  if (!key) throw new Error("Google Address Validation is not configured.");

  const structured = !!(fields.street && fields.city && fields.state);
  const response = await fetch("https://addressvalidation.googleapis.com/v1:validateAddress", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
    body: JSON.stringify({
      address: structured ? {
        regionCode: "US", addressLines: [fields.street, fields.unit].filter(Boolean),
        locality: fields.city, administrativeArea: fields.state, postalCode: fields.zip,
      } : { regionCode: "US", addressLines: [original] },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  }).catch(() => null);
  if (!response?.ok) throw new Error("Google could not validate the address. Try again.");

  const { result } = await response.json() as {
    result?: {
      verdict?: { addressComplete?: boolean; validationGranularity?: string; hasInferredComponents?: boolean;
        hasReplacedComponents?: boolean; hasUnconfirmedComponents?: boolean; hasSpellCorrectedComponents?: boolean };
      address?: {
        formattedAddress?: string;
        postalAddress?: { regionCode?: string; addressLines?: string[]; locality?: string; administrativeArea?: string; postalCode?: string };
        addressComponents?: { componentType: string; componentName?: { text?: string } }[];
      };
    };
  };
  const verdict = result?.verdict;
  const address = result?.address;
  const postal = address?.postalAddress;
  const component = (type: string) =>
    address?.addressComponents?.find((part) => part.componentType === type)?.componentName?.text?.trim() ?? "";
  const [line = "", secondLine = ""] = postal?.addressLines ?? [];
  const apartment = component("subpremise");
  const number = component("street_number");
  const route = component("route");
  const suggestion: AddressFields = {
    address: address?.formattedAddress ?? "",
    street: apartment && !secondLine ? (number && route ? number + " " + route : "") : line,
    unit: secondLine || (apartment ? "Unit " + apartment : ""),
    city: postal?.locality ?? "",
    state: postal?.administrativeArea ?? "",
    zip: postal?.postalCode ?? "",
  };
  if (!verdict?.addressComplete || !["PREMISE", "SUB_PREMISE"].includes(verdict.validationGranularity ?? "") ||
      postal?.regionCode !== "US" || !suggestion.street || !suggestion.city || !suggestion.state || !suggestion.zip ||
      (fields.unit && !suggestion.unit)) {
    return { status: "review", message: "Google could not verify the full address. Check the street number, unit and ZIP." };
  }
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const differs = normalize(original) !== normalize(callAddressLabel(suggestion));
  if (verdict.hasUnconfirmedComponents && !differs) {
    return { status: "review", message: "Google could not confirm every part of this address. Review it before booking." };
  }
  if (!structured || differs || verdict.hasReplacedComponents || verdict.hasInferredComponents || verdict.hasSpellCorrectedComponents) {
    return { status: "choose", original, suggestion, suggestionVerified: !verdict.hasUnconfirmedComponents };
  }
  return { status: "verified", original };
}
