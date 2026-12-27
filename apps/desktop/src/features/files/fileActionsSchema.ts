import { z } from "zod";

export const renameFileSchema = z.object({
  title: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length >= 1 && v.length <= 200, {
      message: "File title must be between 1 and 200 characters.",
    }),
});

export const shareFileSchema = z.object({
  channelId: z.string().min(1, "Select a channel or conversation."),
  comment: z.string().max(1000, "Note must be 1000 characters or fewer."),
});
