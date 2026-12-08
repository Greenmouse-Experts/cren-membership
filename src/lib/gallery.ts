import type { GalleryItem } from "@/types/api";

export const DEFAULT_GALLERY_CATEGORY = "General";
export const DEFAULT_GALLERY_ALT = "CREN gallery moment";

export interface GalleryImage {
  src: string;
  alt: string;
  category?: string | null;
  tags?: string[];
}

/** The API returns gallery status in inconsistent shapes (1/0, "true", "published", "Active"). */
export const isGalleryPublished = (item: Pick<GalleryItem, "status">): boolean => {
  const { status } = item;
  if (typeof status === "boolean") return status;
  if (typeof status === "number") return status === 1;
  if (typeof status === "string") {
    return ["1", "true", "published", "active"].includes(status.trim().toLowerCase());
  }
  return false;
};

/**
 * Normalizes `tags` from either a comma-separated string, a JSON array string,
 * or a string array into a deduplicated list of trimmed tag labels.
 */
export const parseGalleryTags = (tags?: string | string[] | null): string[] => {
  let rawItems: string[] = [];

  if (Array.isArray(tags)) {
    rawItems = tags.filter((tag): tag is string => typeof tag === "string");
  } else if (typeof tags === "string") {
    const trimmed = tags.trim();
    if (!trimmed) return [];

    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          rawItems = parsed.filter((tag): tag is string => typeof tag === "string");
        } else {
          rawItems = trimmed.split(",");
        }
      } catch {
        rawItems = trimmed.split(",");
      }
    } else {
      rawItems = trimmed.split(",");
    }
  }

  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of rawItems) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }

  return result;
};

export const formatGalleryTags = (tags?: string | string[] | null): string =>
  parseGalleryTags(tags).join(", ");

export const removeGalleryTag = (tagsValue: string, tagToRemove: string): string => {
  const target = tagToRemove.trim().toLowerCase();
  return parseGalleryTags(tagsValue)
    .filter((tag) => tag.toLowerCase() !== target)
    .join(", ");
};

export const getGalleryCategories = (items: Array<Pick<GalleryItem, "category">>): string[] => {
  const seen = new Set<string>();
  const categories: string[] = [];

  for (const item of items) {
    const clean = item.category?.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    categories.push(clean);
  }

  return categories;
};

export interface CategoryGroup<T> {
  category: string;
  items: T[];
}

export const groupGalleryByCategory = <T extends { category?: string | null }>(
  items: T[],
  fallbackCategory = DEFAULT_GALLERY_CATEGORY,
): CategoryGroup<T>[] => {
  const groups = new Map<string, CategoryGroup<T>>();
  const uncategorized: T[] = [];

  for (const item of items) {
    const clean = item.category?.trim();
    if (!clean) {
      uncategorized.push(item);
      continue;
    }

    const key = clean.toLowerCase();
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      groups.set(key, { category: clean, items: [item] });
    }
  }

  const result = Array.from(groups.values());
  if (uncategorized.length > 0) {
    result.push({ category: fallbackCategory, items: uncategorized });
  }

  return result;
};

export const toGalleryImages = (items: GalleryItem[]): GalleryImage[] =>
  items
    .filter((item) => {
      if (!item.image) return false;
      return item.status === null || item.status === undefined || isGalleryPublished(item);
    })
    .map((item) => ({
      src: item.image as string,
      alt: item.title ?? DEFAULT_GALLERY_ALT,
      category: item.category?.trim() || null,
      tags: parseGalleryTags(item.tags),
    }));
