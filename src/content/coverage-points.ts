// Projected community centers outside the Census incorporated-place layer.
// https://en.wikipedia.org/wiki/Indian_Land,_South_Carolina
// https://en.wikipedia.org/wiki/Steele_Creek,_North_Carolina
export const otherPoints: Record<string, [number, number]> = {
  "Indian Land": [117, 1498],
  "Steele Creek": [18, 1366],
  // NC locality centers projected with the same scale as scripts/build-coverage.mjs.
  // Coordinates from the respective Wikipedia locality entries and GNIS 990591 (Mount Ulla).
  Cleveland: [259, 767],
  Woodleaf: [333, 731],
  Colfax: [802, 388],
  Linwood: [555, 749],
  "Pleasant Garden": [1010, 541],
  "Mount Ulla": [222, 842],
  Spencer: [468, 801],
};
