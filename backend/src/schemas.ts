import { z } from 'zod'

export const langSchema = z.enum(['en', 'ar']).default('en')

export const projectSlugParams = z.object({
  slug: z.string().trim().min(1).max(120),
})

export const towerIdParams = z.object({
  id: z.string().trim().min(1).max(120),
})

export const unitIdParams = z.object({
  id: z.string().trim().min(1).max(120),
})

export const bootstrapQuery = z.object({
  lang: langSchema,
})

export const unitListQuery = z.object({
  lang: langSchema,
  status: z.enum(['available', 'reserved', 'sold', 'coming_soon']).optional(),
  view: z.string().trim().max(64).optional(),
  type: z.string().trim().max(80).optional(),
  floor: z.string().trim().max(20).optional(),
})

const optionalEmail = z.preprocess(
  (value) => (value === '' || value === null ? undefined : value),
  z.string().trim().email().max(200).optional(),
)

const optionalPhone = z.preprocess(
  (value) => (value === '' || value === null ? undefined : value),
  z.string().trim().min(5).max(40).optional(),
)

export const createEnquirySchema = z
  .object({
    projectId: z.string().trim().min(1).max(120).optional(),
    unitId: z.string().trim().min(1).max(120).optional(),
    name: z.string().trim().min(2).max(120),
    email: optionalEmail,
    phone: optionalPhone,
    message: z.string().trim().max(2000).optional(),
    consent: z.literal(true),
    language: langSchema,
    source: z.string().trim().max(80).optional(),
  })
  .refine((value) => Boolean(value.email || value.phone), {
    message: 'An email or phone number is required.',
    path: ['email'],
  })

export type CreateEnquiryInput = z.infer<typeof createEnquirySchema>
