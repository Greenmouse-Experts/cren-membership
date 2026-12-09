import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AddGallery from "@/app/admin/Gallery/AddDGallery";
import EditGallery from "@/app/admin/Gallery/EditGallery";
import GalleryPage from "@/app/pages/admin/Gallery";
import {
  formatGalleryTags,
  getGalleryCategories,
  groupGalleryByCategory,
  isGalleryPublished,
  parseGalleryTags,
  removeGalleryTag,
  toGalleryImages,
} from "@/lib/gallery";
import PhotoGallerySection from "@/routes/-home-comps/PhotoGallerySection";
import type { GalleryItem } from "@/types/api";

vi.mock("axios", () => ({ default: { post: vi.fn(), get: vi.fn() } }));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const storage = vi.hoisted(() => ({
  getItem: vi.fn(),
  setItem: vi.fn(),
  clear: vi.fn(),
}));
vi.stubGlobal("localStorage", storage);

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

const galleryRecord = (overrides: Partial<GalleryItem> = {}): GalleryItem => ({
  id: 1,
  title: "CREN Summit",
  image: "https://example.com/a.png",
  category: "Summits",
  tags: "solar, policy",
  status: "Active",
  ...overrides,
});

describe("gallery helpers", () => {
  it("parses tags from comma-separated strings, JSON strings, and arrays", () => {
    expect(parseGalleryTags("solar, clean energy, Solar,  ")).toEqual(["solar", "clean energy"]);
    expect(parseGalleryTags('["awards", "2026", "Awards"]')).toEqual(["awards", "2026"]);
    expect(parseGalleryTags(["wind", " Wind ", "hydro"])).toEqual(["wind", "hydro"]);
    expect(parseGalleryTags(null)).toEqual([]);
  });

  it("formats and removes tags cleanly", () => {
    expect(formatGalleryTags(["solar", "wind"])).toBe("solar, wind");
    expect(removeGalleryTag("solar, wind, hydro", "wind")).toBe("solar, hydro");
  });

  it("extracts unique categories case-insensitively", () => {
    expect(
      getGalleryCategories([
        galleryRecord({ category: "Awards" }),
        galleryRecord({ category: "awards" }),
        galleryRecord({ category: "Workshops" }),
        galleryRecord({ category: null }),
      ]),
    ).toEqual(["Awards", "Workshops"]);
  });

  it("groups items by category with uncategorized items placed last", () => {
    const groups = groupGalleryByCategory([
      { id: 1, category: null },
      { id: 2, category: "Awards" },
      { id: 3, category: "awards" },
      { id: 4, category: "Workshops" },
    ]);

    expect(groups).toEqual([
      {
        category: "Awards",
        items: [
          { id: 2, category: "Awards" },
          { id: 3, category: "awards" },
        ],
      },
      { category: "Workshops", items: [{ id: 4, category: "Workshops" }] },
      { category: "General", items: [{ id: 1, category: null }] },
    ]);
  });

  it("normalizes gallery publication status", () => {
    expect(isGalleryPublished({ status: "Active" })).toBe(true);
    expect(isGalleryPublished({ status: 1 })).toBe(true);
    expect(isGalleryPublished({ status: false })).toBe(false);
    expect(isGalleryPublished({ status: "Inactive" })).toBe(false);
  });
});

describe("toGalleryImages", () => {
  it("maps category and tags and filters inactive items", () => {
    const images = toGalleryImages([
      galleryRecord({ id: 1, title: "Award Night", category: "Awards", tags: "gala, energy" }),
      galleryRecord({ id: 2, status: "Inactive" }),
      galleryRecord({ id: 3, image: null }),
    ]);

    expect(images).toEqual([
      {
        src: "https://example.com/a.png",
        alt: "Award Night",
        category: "Awards",
        tags: ["gala", "energy"],
      },
    ]);
  });
});

describe("PhotoGallerySection", () => {
  it("groups images by category, filters via tabs, and shows category/tags in lightbox", () => {
    render(
      <QueryClientProvider client={createQueryClient()}>
        <PhotoGallerySection
          images={[
            {
              src: "https://example.com/1.png",
              alt: "Summit Keynote",
              category: "Summits",
              tags: ["solar", "keynote"],
            },
            {
              src: "https://example.com/2.png",
              alt: "Battery Lab",
              category: "Workshops",
              tags: ["training"],
            },
            {
              src: "https://example.com/3.png",
              alt: "Community Photo",
              category: null,
              tags: [],
            },
          ]}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByRole("heading", { name: "Summits" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Workshops" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "General" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Workshops (1)" }));
    expect(screen.queryByRole("heading", { name: "Summits" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Workshops" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "View full image: Battery Lab" }));
    const dialog = screen.getByRole("dialog", { name: "Gallery image viewer" });
    expect(dialog).toHaveTextContent("Workshops");
    expect(dialog).toHaveTextContent("#training");
  });
});

describe("Admin Gallery forms", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storage.clear();
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => "blob:mock");
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    }
  });

  it("submits title, category, tags, and image when adding a gallery item", async () => {
    vi.mocked(axios.post).mockResolvedValue({ data: { code: 201, message: "Created" } });
    const close = vi.fn();
    const refetch = vi.fn();

    render(
      <QueryClientProvider client={createQueryClient()}>
        <AddGallery close={close} refetch={refetch} existingCategories={["Awards"]} />
      </QueryClientProvider>,
    );

    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Solar Expo" },
    });
    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "Exhibitions" },
    });
    fireEvent.change(screen.getByLabelText("Tags"), {
      target: { value: "solar, expo, lagos" },
    });

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(["img"], "expo.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [file] } });

    fireEvent.submit(screen.getByRole("button", { name: "Add Image" }).closest("form")!);

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const [, formData] = vi.mocked(axios.post).mock.calls[0]!;
    expect(formData).toBeInstanceOf(FormData);
    expect((formData as FormData).get("title")).toBe("Solar Expo");
    expect((formData as FormData).get("category")).toBe("Exhibitions");
    expect((formData as FormData).get("tags")).toBe("solar, expo, lagos");
    expect((formData as FormData).get("image")).toBe(file);
  });

  it("prefills and updates title, category, and tags in EditGallery", async () => {
    vi.mocked(axios.post).mockResolvedValue({ data: { code: 200, message: "Updated" } });
    const close = vi.fn();
    const refetch = vi.fn();

    render(
      <QueryClientProvider client={createQueryClient()}>
        <EditGallery
          item={galleryRecord({
            id: 42,
            title: "Old Title",
            category: "Workshops",
            tags: ["solar", "training"],
          })}
          close={close}
          refetch={refetch}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByLabelText("Category")).toHaveValue("Workshops");
    expect(screen.getByLabelText("Tags")).toHaveValue("solar, training");

    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "Summits" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Remove tag training" }));

    fireEvent.submit(screen.getByRole("button", { name: "Save Changes" }).closest("form")!);

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const [, formData] = vi.mocked(axios.post).mock.calls[0]!;
    expect(formData).toBeInstanceOf(FormData);
    expect((formData as FormData).get("gallery_id")).toBe("42");
    expect((formData as FormData).get("title")).toBe("Old Title");
    expect((formData as FormData).get("category")).toBe("Summits");
    expect((formData as FormData).get("tags")).toBe("solar");
  });

  it("preserves Add and Edit form edits when window focus triggers a background refetch", async () => {
    vi.mocked(axios.get).mockResolvedValue({
      data: {
        code: 200,
        message: "OK",
        data: [
          galleryRecord({
            id: 7,
            title: "Initial Title",
            category: "Summits",
            tags: "solar, policy",
          }),
        ],
      },
    });

    const queryClient = createQueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <GalleryPage />
      </QueryClientProvider>,
    );

    await screen.findByText("Initial Title");

    // Open Add modal, make edits, simulate leaving window & returning (focus refetch)
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Unsaved New Photo" } });
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "Workshops" } });
    fireEvent.change(screen.getByLabelText("Tags"), { target: { value: "draft, battery" } });

    focusManager.setFocused(false);
    focusManager.setFocused(true);

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText("Title")).toHaveValue("Unsaved New Photo");
    expect(screen.getByLabelText("Category")).toHaveValue("Workshops");
    expect(screen.getByLabelText("Tags")).toHaveValue("draft, battery");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    // Open Edit modal, make edits, simulate leaving window & returning (focus refetch)
    fireEvent.click(screen.getByRole("button", { name: "Edit Initial Title" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Edited Title" } });
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "Awards" } });

    focusManager.setFocused(false);
    focusManager.setFocused(true);

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(3));
    expect(screen.getByLabelText("Title")).toHaveValue("Edited Title");
    expect(screen.getByLabelText("Category")).toHaveValue("Awards");
    expect(screen.getByLabelText("Tags")).toHaveValue("solar, policy");
  });
});
