import type { MetadataRoute } from "next";
import { brandPages } from "@/content/brand-pages";
import { serviceAreaPages } from "@/content/service-areas";
import { getPublicBlogPosts } from "@/content/blog-posts";
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const publicBlogPosts = getPublicBlogPosts();
  const baseUrl = "https://www.daplappliance.com";

  return [
    {
      url: baseUrl,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/refrigerator-repair-charlotte-nc`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/washer-repair-charlotte-nc`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/dryer-repair-charlotte-nc`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/dishwasher-repair-charlotte-nc`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/oven-repair-charlotte-nc`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/cooktop-repair-charlotte-nc`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/freezer-repair-charlotte-nc`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/ice-machine-repair-charlotte-nc`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/wine-cooler-repair-charlotte-nc`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/commercial-refrigerator-repair-charlotte-nc`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...serviceAreaPages.map((page) => ({
      url: `${baseUrl}/${page.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...brandPages.map((page) => ({
      url: `${baseUrl}/brands/${page.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    {
      url: `${baseUrl}/booking`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/new-customer-offer`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/blog`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    ...publicBlogPosts.map((post) => ({
      url: `${baseUrl}/blog/${post.slug}`,
      lastModified: new Date(post.updatedAt ?? post.publishedAt ?? post.scheduledFor),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    {
      url: `${baseUrl}/privacy-policy`,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/dapl-telegram-alerts`,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/terms-and-conditions`,
      changeFrequency: "yearly",
      priority: 0.4,
    },
  ];
}
