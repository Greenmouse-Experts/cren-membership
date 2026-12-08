import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

import useGetHook from "@/app/hook/useGet";
import {
  DEFAULT_GALLERY_ALT,
  groupGalleryByCategory,
  toGalleryImages,
  type GalleryImage,
} from "@/lib/gallery";
import type { GalleryItem } from "@/types/api";

export type { GalleryImage };

interface PhotoGallerySectionProps {
  /** Gallery photos to render. Defaults to the public `get/galleries` endpoint. */
  images?: GalleryImage[];
  /** Section heading. */
  title?: string;
  /** Small supporting copy shown to the right of the heading. */
  description?: string;
  /** Group gallery photos into category sections. Defaults to `true`. */
  groupByCategory?: boolean;
}

/**
 * Reusable photo gallery section backed by the public gallery endpoint
 * (`get/galleries`). Clicking a thumbnail opens a lightbox with the full
 * image, navigable with arrow keys or on-screen buttons.
 */
export default function PhotoGallerySection({
  images,
  title = "Photo Gallery",
  description,
  groupByCategory = true,
}: PhotoGallerySectionProps) {
  const galleryQuery = useGetHook<GalleryItem[]>("get/galleries", {
    enabled: images === undefined,
  });
  const galleryImages = useMemo(
    () => images ?? toGalleryImages(galleryQuery.data?.data ?? []),
    [images, galleryQuery.data?.data],
  );

  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const hasNamedCategories = useMemo(
    () => galleryImages.some((image) => Boolean(image.category?.trim())),
    [galleryImages],
  );

  const groupedImages = useMemo(() => groupGalleryByCategory(galleryImages), [galleryImages]);

  const shouldGroup = groupByCategory && hasNamedCategories;

  const visibleGroups = useMemo(() => {
    if (!shouldGroup) return [];
    if (activeCategory === "all") return groupedImages;
    const target = activeCategory.toLowerCase();
    return groupedImages.filter((group) => group.category.toLowerCase() === target);
  }, [shouldGroup, activeCategory, groupedImages]);

  const visibleImages = useMemo(
    () => (shouldGroup ? visibleGroups.flatMap((group) => group.items) : galleryImages),
    [shouldGroup, visibleGroups, galleryImages],
  );

  useEffect(() => {
    if (
      activeCategory !== "all" &&
      !groupedImages.some((group) => group.category.toLowerCase() === activeCategory.toLowerCase())
    ) {
      setActiveCategory("all");
    }
  }, [activeCategory, groupedImages]);

  const closeLightbox = useCallback(() => setLightboxIndex(null), []);

  const showPrev = useCallback(() => {
    setLightboxIndex((current) =>
      current === null || visibleImages.length === 0
        ? null
        : (current - 1 + visibleImages.length) % visibleImages.length,
    );
  }, [visibleImages.length]);

  const showNext = useCallback(() => {
    setLightboxIndex((current) =>
      current === null || visibleImages.length === 0 ? null : (current + 1) % visibleImages.length,
    );
  }, [visibleImages.length]);

  useEffect(() => {
    if (lightboxIndex === null) return undefined;

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeLightbox();
      if (event.key === "ArrowLeft") showPrev();
      if (event.key === "ArrowRight") showNext();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightboxIndex, closeLightbox, showPrev, showNext]);

  useEffect(() => {
    if (lightboxIndex !== null && lightboxIndex >= visibleImages.length) {
      setLightboxIndex(visibleImages.length ? visibleImages.length - 1 : null);
    }
  }, [visibleImages.length, lightboxIndex]);

  const lightboxImage = lightboxIndex === null ? null : visibleImages[lightboxIndex];

  const renderThumbnail = (image: GalleryImage, globalIndex: number, keyPrefix: string) => {
    const tags = image.tags ?? [];
    return (
      <button
        key={`${keyPrefix}-${image.src}-${globalIndex}`}
        type="button"
        onClick={() => setLightboxIndex(globalIndex)}
        aria-label={`View full image: ${image.alt}`}
        className="group relative overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075b2f] focus-visible:ring-offset-2"
      >
        <img
          src={image.src}
          alt={image.alt}
          loading="lazy"
          className="aspect-square w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.05]"
        />
        {(image.alt !== DEFAULT_GALLERY_ALT || tags.length > 0) && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col justify-end bg-gradient-to-t from-black/75 via-black/35 to-transparent p-3 text-left opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
            <span className="line-clamp-1 text-[0.78rem] font-medium text-white">{image.alt}</span>
            {tags.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-white/20 px-1.5 py-0.5 text-[0.65rem] text-white/95 backdrop-blur-xs"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </button>
    );
  };

  let runningIndex = 0;

  return (
    <section className="bg-white">
      <div className="container mx-auto px-5 py-14 sm:px-8 sm:py-16 lg:px-10 lg:py-20">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="text-balance text-[clamp(2rem,3.8vw,2.9rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-[#075b2f]">
            {title}
          </h2>
          {description && (
            <p className="max-w-[300px] pb-1 text-pretty text-[0.8rem] leading-[1.7] text-[#5f6a62] sm:max-w-[340px] sm:text-[0.84rem]">
              {description}
            </p>
          )}
        </div>

        {images === undefined && galleryQuery.isLoading ? (
          <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 md:gap-3 xl:grid-cols-5 lg:mt-10">
            {Array.from({ length: 10 }).map((_, index) => (
              <div
                key={index}
                aria-hidden="true"
                className="aspect-square animate-pulse rounded-xl bg-[#f1f5ec]"
              />
            ))}
          </div>
        ) : galleryImages.length === 0 ? (
          <p className="mt-8 text-pretty text-[0.9rem] text-[#5f6a62] lg:mt-10">
            Gallery images will appear here soon.
          </p>
        ) : shouldGroup ? (
          <div className="mt-8 space-y-10 lg:mt-10">
            {groupedImages.length > 1 && (
              <div
                role="tablist"
                aria-label="Filter gallery by category"
                className="flex flex-wrap items-center gap-2"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === "all"}
                  onClick={() => setActiveCategory("all")}
                  className={`rounded-full px-4 py-1.5 text-[0.8rem] font-medium transition-colors ${
                    activeCategory === "all"
                      ? "bg-[#075b2f] text-white"
                      : "bg-[#f1f5ec] text-[#075b2f] hover:bg-[#075b2f]/10"
                  }`}
                >
                  All ({galleryImages.length})
                </button>
                {groupedImages.map((group) => {
                  const isSelected = activeCategory.toLowerCase() === group.category.toLowerCase();
                  return (
                    <button
                      key={group.category}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveCategory(group.category)}
                      className={`rounded-full px-4 py-1.5 text-[0.8rem] font-medium transition-colors ${
                        isSelected
                          ? "bg-[#075b2f] text-white"
                          : "bg-[#f1f5ec] text-[#075b2f] hover:bg-[#075b2f]/10"
                      }`}
                    >
                      {group.category} ({group.items.length})
                    </button>
                  );
                })}
              </div>
            )}

            <div className="space-y-10">
              {visibleGroups.map((group) => (
                <div key={group.category} className="space-y-4">
                  <div className="flex items-baseline justify-between border-b border-[#075b2f]/10 pb-2.5">
                    <h3 className="text-[1.2rem] font-semibold tracking-[-0.015em] text-[#075b2f] sm:text-[1.35rem]">
                      {group.category}
                    </h3>
                    <span className="text-[0.78rem] font-medium text-[#5f6a62]">
                      {group.items.length} {group.items.length === 1 ? "photo" : "photos"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 md:gap-3 xl:grid-cols-5">
                    {group.items.map((image) => {
                      const currentIndex = runningIndex++;
                      return renderThumbnail(image, currentIndex, group.category);
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 md:gap-3 xl:grid-cols-5 lg:mt-10">
            {galleryImages.map((image, index) => renderThumbnail(image, index, "flat"))}
          </div>
        )}
      </div>

      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Gallery image viewer"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={closeLightbox}
        >
          <button
            type="button"
            aria-label="Close viewer"
            onClick={closeLightbox}
            className="absolute right-4 top-4 flex size-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <X aria-hidden="true" className="size-5" />
          </button>

          {visibleImages.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={(event) => {
                  event.stopPropagation();
                  showPrev();
                }}
                className="absolute left-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 lg:left-6"
              >
                <ChevronLeft aria-hidden="true" className="size-6" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={(event) => {
                  event.stopPropagation();
                  showNext();
                }}
                className="absolute right-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 lg:right-6"
              >
                <ChevronRight aria-hidden="true" className="size-6" />
              </button>
            </>
          )}

          <figure
            className="max-h-full max-w-full animate-in"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={lightboxImage.src}
              alt={lightboxImage.alt}
              className="max-h-[82vh] w-auto max-w-full rounded-xl object-contain shadow-2xl"
            />
            <figcaption className="mt-4 flex flex-col items-center gap-2 text-center text-[0.82rem] text-white/85">
              <div>
                {lightboxImage.alt}
                <span className="ml-2 text-white/60">
                  {lightboxIndex === null ? "" : `${lightboxIndex + 1} / ${visibleImages.length}`}
                </span>
              </div>
              {(lightboxImage.category ||
                (lightboxImage.tags && lightboxImage.tags.length > 0)) && (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {lightboxImage.category && (
                    <span className="rounded-full bg-[#9bd64e]/20 px-2.5 py-0.5 text-[0.72rem] font-medium text-[#9bd64e]">
                      {lightboxImage.category}
                    </span>
                  )}
                  {lightboxImage.tags?.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-white/10 px-2.5 py-0.5 text-[0.72rem] text-white/80"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </figcaption>
          </figure>
        </div>
      )}
    </section>
  );
}
