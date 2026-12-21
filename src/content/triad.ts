// Postal coverage within our Triad route, not municipal boundaries.
export const triadZips = {
  Greensboro: [
    "27401",
    "27403",
    "27405",
    "27406",
    "27407",
    "27408",
    "27409",
    "27410",
  ],
  "Winston-Salem": [
    "27101",
    "27103",
    "27104",
    "27105",
    "27106",
    "27107",
    "27127",
  ],
  "High Point": ["27260", "27262", "27263", "27265"],
  Lexington: ["27292", "27295"],
  Salisbury: ["28144", "28146", "28147"],
  Mocksville: ["27028"],
  Clemmons: ["27012"],
  Thomasville: ["27360"],
  Kernersville: ["27284"],
  Advance: ["27006"],
  Jamestown: ["27282"],
  "Cleveland": ["27013"],
  "Woodleaf": ["27054"],
  "Colfax": ["27235"],
  "Linwood": ["27299"],
  "Pleasant Garden": ["27313"],
  "Mount Ulla": ["28125"],
  "Spencer": ["28159"],
};
export type TriadCity = keyof typeof triadZips;
export function isTriadCity(city: string): city is TriadCity {
  return Object.hasOwn(triadZips, city);
}
