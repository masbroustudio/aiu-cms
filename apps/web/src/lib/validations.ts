import { z } from "zod";

export const createPostSchema = z.object({
  title: z.string().min(1, "Title is required").max(200, "Title too long"),
  type: z.enum(["post", "page"]),
  excerpt: z.string().max(500).optional(),
  contentJson: z.any().optional(),
  seo: z
    .object({
      metaTitle: z.string().max(70).optional(),
      metaDescription: z.string().max(160).optional(),
      ogImage: z.string().url().optional(),
    })
    .optional(),
  featuredMediaId: z.string().uuid().optional(),
  termIds: z.array(z.string().uuid()).optional(),
});

export const signupSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  email: z.string().email("Invalid email format"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/\d/, "Password must contain at least one number"),
});

export const topupSchema = z.object({
  packageId: z.string().uuid().optional(),
  customAmount: z.number().min(10000).max(100000000).optional(),
});
