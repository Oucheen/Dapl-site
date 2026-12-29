export const issues: Record<string, string[]> = {
  Refrigerator: [
    "Not cooling",
    "Leaking water",
    "Ice maker issue",
    "Unusual noise",
  ],
  Washer: ["Not draining", "Won’t spin", "Leaking water", "Shaking or noisy"],
  Dryer: ["No heat", "Won’t start", "Takes too long", "Unusual noise"],
  Dishwasher: ["Not cleaning", "Not draining", "Leaking water", "Won’t start"],
  Oven: ["Not heating", "Uneven temperature", "Door issue", "Error code"],
  Cooktop: [
    "Burner not working",
    "Ignition issue",
    "Temperature issue",
    "Installation",
  ],
  Freezer: ["Not freezing", "Frost buildup", "Leaking water", "Unusual noise"],
  "Ice Machine": ["No ice", "Low output", "Leaking water", "Unusual noise"],
  "Wine Cooler": ["Not cooling", "Temperature issue", "Unusual noise"],
  "Commercial Refrigerator": [
    "Not cooling",
    "Leaking water",
    "Frost buildup",
    "Unusual noise",
  ],
  "Other / not sure": ["Won’t start", "Not working properly", "Installation"],
};
export function newUnit(type = "") {
  return {
    type: Object.hasOwn(issues, type) ? type : "",
    problems: [] as string[],
    insertedSymptoms: [] as string[],
    assistantText: "",
    details: "",
    model: "",
  };
}
export type Unit = ReturnType<typeof newUnit>;
export function formatPhone(raw: string) {
  const digits = raw.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  if (digits.length > 10) return raw;
  if (digits.length <= 3) return digits;
  return (
    "(" +
    digits.slice(0, 3) +
    ") " +
    digits.slice(3, 6) +
    (digits.length > 6 ? "-" + digits.slice(6) : "")
  );
}
export function describe(units: Unit[]) {
  const names = Array.from(new Set(units.map((u) => u.type)))
    .map((name) => {
      const count = units.filter((u) => u.type === name).length;
      return count > 1 ? count + " × " + name : name;
    })
    .join(", ");
  const appliance = names.length <= 80 ? names : units.length + " appliances";
  const model = units.length === 1 ? units[0].model.trim() : "";
  const symptoms = units
    .map((u, i) =>
      [
        units.length > 1 &&
          i +
            1 +
            ". " +
            u.type +
            (u.model.trim() ? " · Model: " + u.model.trim() : ""),
        u.problems
          .filter((problem) => !u.details.split("\n").includes(problem))
          .join(", "),
        u.details.trim(),
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
  return { appliance, model, symptoms };
}
export function localDate(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
