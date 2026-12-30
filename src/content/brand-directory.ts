import profiles from "./brand-profiles.json";

export const brandPagesDirectory = profiles.map(({ name, slug, logo }) => ({
  name,
  slug,
  logo,
}));
