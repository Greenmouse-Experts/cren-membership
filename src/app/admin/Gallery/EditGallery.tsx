import { useEffect, useId, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "react-toastify";
import { ImagePlus, X } from "lucide-react";

import usePostHook from "@/app/hook/usePost";
import { formatGalleryTags, parseGalleryTags, removeGalleryTag } from "@/lib/gallery";
import type { GalleryItem } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const galleryFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required."),
  category: z.string().trim().min(1, "Category is required."),
  tags: z.string(),
  image: z.instanceof(File).optional(),
});

type GalleryFormValues = z.infer<typeof galleryFormSchema>;

interface EditGalleryProps {
  item: GalleryItem | null;
  refetch: () => void;
  close: () => void;
  existingCategories?: string[];
}

export default function EditGallery({
  item,
  refetch,
  close,
  existingCategories = [],
}: EditGalleryProps) {
  const { handlePost, isLoading } = usePostHook();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const categoryListId = useId();
  const lastItemIdRef = useRef<GalleryItem["id"] | undefined>(item?.id);

  const form = useForm<GalleryFormValues>({
    resolver: zodResolver(galleryFormSchema),
    defaultValues: {
      title: item?.title ?? "",
      category: item?.category ?? "",
      tags: formatGalleryTags(item?.tags),
      image: undefined,
    },
  });

  useEffect(() => {
    if (lastItemIdRef.current === item?.id) return;
    lastItemIdRef.current = item?.id;

    if (item) {
      form.reset({
        title: item.title ?? "",
        category: item.category ?? "",
        tags: formatGalleryTags(item.tags),
        image: undefined,
      });
    } else {
      form.reset({ title: "", category: "", tags: "", image: undefined });
    }
    setPreviewUrl(null);
  }, [item, form]);

  const watchedImage = form.watch("image");
  const watchedTags = form.watch("tags");
  const parsedTags = parseGalleryTags(watchedTags);

  useEffect(() => {
    if (!(watchedImage instanceof File)) {
      setPreviewUrl(null);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(watchedImage);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [watchedImage]);

  const onSubmit = (values: GalleryFormValues) => {
    if (!item?.id) return;

    const payload = new FormData();
    payload.append("gallery_id", String(item.id));
    payload.append("title", values.title.trim());
    payload.append("category", values.category.trim());
    payload.append("tags", formatGalleryTags(values.tags));
    if (values.image instanceof File) {
      payload.append("image", values.image);
    }

    handlePost("admin/frontend/update/gallery", payload, undefined, () => {
      toast.success("Gallery updated successfully");
      refetch();
      close();
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input placeholder="e.g. Energy Awards 2026" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="category"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Category</FormLabel>
              <FormControl>
                <Input
                  list={existingCategories.length > 0 ? categoryListId : undefined}
                  placeholder="e.g. Conferences & Summits, Workshops, Awards"
                  {...field}
                />
              </FormControl>
              {existingCategories.length > 0 && (
                <datalist id={categoryListId}>
                  {existingCategories.map((category) => (
                    <option key={category} value={category} />
                  ))}
                </datalist>
              )}
              <FormDescription className="text-xs">
                Gallery photos are grouped by category on the public page.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="tags"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tags</FormLabel>
              <FormControl>
                <Input placeholder="e.g. solar, clean energy, abuja" {...field} />
              </FormControl>
              <FormDescription className="text-xs">
                Optional. Separate multiple tags with commas.
              </FormDescription>
              {parsedTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {parsedTags.map((tag) => (
                    <Badge
                      key={tag}
                      variant="secondary"
                      className="gap-1 bg-[#075b2f]/10 text-[#075b2f] hover:bg-[#075b2f]/15"
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        aria-label={`Remove tag ${tag}`}
                        onClick={() =>
                          form.setValue("tags", removeGalleryTag(field.value, tag), {
                            shouldDirty: true,
                          })
                        }
                        className="rounded-full p-0.5 transition-colors hover:bg-[#075b2f]/15"
                      >
                        <X aria-hidden="true" className="size-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="image"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Image</FormLabel>
              <FormDescription className="text-xs">
                Leave unchanged to keep the current image.
              </FormDescription>

              {previewUrl ? (
                <div className="flex items-center gap-3">
                  <img
                    src={previewUrl}
                    alt="New image preview"
                    className="h-20 w-28 rounded-md object-cover"
                  />
                  <FormControl>
                    <Input
                      type="file"
                      accept="image/*"
                      className="w-full cursor-pointer"
                      onChange={(event) => field.onChange(event.target.files?.[0])}
                    />
                  </FormControl>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  {item?.image && (
                    <img
                      src={item.image}
                      alt={item.title ?? "Current gallery image"}
                      className="h-20 w-28 rounded-md object-cover"
                    />
                  )}
                  <FormControl>
                    <label
                      tabIndex={0}
                      className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-input bg-muted/30 px-6 py-6 text-center transition-colors hover:border-[#015907] hover:bg-[#015907]/5"
                    >
                      <ImagePlus aria-hidden="true" className="size-6 text-muted-foreground" />
                      <span className="text-sm font-medium text-muted-foreground">
                        {item?.image ? "Replace image" : "Upload an image"}
                      </span>
                      <Input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(event) => field.onChange(event.target.files?.[0])}
                      />
                    </label>
                  </FormControl>
                </div>
              )}
              {form.formState.errors.image?.message && (
                <FormMessage>{form.formState.errors.image.message}</FormMessage>
              )}
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-3 pt-3">
          <Button type="button" variant="outline" onClick={close} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isLoading}
            className="min-w-28 bg-[#015907] text-white hover:bg-[#015907]/90"
          >
            {isLoading ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
