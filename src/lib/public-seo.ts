import type { Metadata } from "next";

const fallback = {
  url: "/images/og/dapl-appliance-repair.jpg",
  width: 1200,
  height: 630,
  alt: "DAPL Appliance Repair serving North Carolina and South Carolina",
};

type SocialPage = {
  title: string;
  description: string;
  url: string;
  image?: typeof fallback;
} & ({ type?: "website" } | {
  type: "article";
  publishedTime: string;
  modifiedTime: string;
  authors: string[];
});

export function socialMetadata({ image = fallback, ...page }: SocialPage): Metadata {
  const images = [{ ...image, url: new URL(image.url, "https://www.daplappliance.com") }];
  return {
    openGraph: {
      type: "website",
      ...page,
      locale: "en_US",
      siteName: "DAPL Appliance Repair",
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: page.title,
      description: page.description,
      images,
    },
  };
}

const communities = new Set([
  "Indian Land", "Advance", "Colfax", "Linwood", "Mount Ulla", "Woodleaf",
]);

export function createCitySchema(name: string, state: "NC" | "SC") {
  const region = {
    "@type": "State",
    name: state === "SC" ? "South Carolina" : "North Carolina",
    containedInPlace: { "@type": "Country", name: "United States" },
  };
  if (name === "Steele Creek") {
    return {
      "@type": "Place",
      name,
      containedInPlace: { "@type": "City", name: "Charlotte", containedInPlace: region },
    };
  }
  return {
    "@type": communities.has(name) ? "Place" : "City",
    name,
    containedInPlace: region,
  };
}
