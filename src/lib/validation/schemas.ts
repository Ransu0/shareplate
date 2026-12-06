/* Server-side input schemas (plan §10). Client checks are only a usability aid. */
import { z } from "zod";

const uuid = z.string().uuid();
const idemKey = z.string().min(8).max(100);
const qty = z.coerce.number().positive().max(100000);
const trimmed = (max: number) => z.string().trim().max(max);

export const CATEGORY = z.enum(["prepared-meals", "bakery", "produce", "dairy", "packaged", "beverages"]);
export const UNIT = z.enum(["kg", "servings", "packs", "liters", "pieces"]);
export const STORAGE = z.enum(["room-temp", "chilled", "frozen", "hot-holding"]);

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});

export const signUpSchema = z.object({
  displayName: z.string().trim().min(1, "Enter your name.").max(120),
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters."),
  orgType: z.enum(["donor", "recipient", "volunteer"]),
});

export const volunteerProfileSchema = z.object({
  city: z.string().trim().min(2, "Enter your city.").max(80),
  barangay: z.string().trim().max(80).default(""),
  availability: z.string().trim().max(300).default(""),
});

export const deliveryTaskUpdateSchema = z.object({
  taskId: uuid,
  status: z.enum(["PICKED_UP", "DELIVERED"]),
  notes: trimmed(1000).default(""),
});

export const registerOrgSchema = z.object({
  name: z.string().trim().min(2, "Enter the organization name.").max(160),
  type: z.enum(["donor", "recipient", "both"]),
  city: z.string().trim().min(2).max(80),
  barangay: z.string().trim().min(1, "Enter the barangay.").max(80),
  about: trimmed(600).default(""),
  address: trimmed(300).default(""),
  contactName: trimmed(120).default(""),
  contactPhone: trimmed(30).default(""),
  documentPaths: z.array(z.string().max(400)).max(5).default([]),
});

export const createDonationSchema = z
  .object({
    orgId: uuid,
    title: z.string().trim().min(3, "Title needs at least 3 characters.").max(120),
    description: trimmed(2000),
    category: CATEGORY,
    quantity: qty,
    unit: UNIT,
    preparedAt: z.string().datetime({ offset: true }).nullable(),
    windowStart: z.string().datetime({ offset: true }),
    deadline: z.string().datetime({ offset: true }),
    storage: STORAGE,
    allergens: z.array(z.string().trim().max(30)).max(12),
    pickupArea: z.string().trim().min(2).max(160),
    pickupAddress: trimmed(300),
    contactName: trimmed(120),
    contactPhone: trimmed(30),
    handlingNotes: trimmed(1000),
    publish: z.boolean(),
    /** Set when the description started as an AI draft the donor then reviewed. */
    aiGenerationId: uuid.nullable().optional(),
  })
  .refine((v) => new Date(v.deadline) > new Date(v.windowStart), { message: "Deadline must be after the pickup window opens.", path: ["deadline"] });

export const donationStatusSchema = z.object({ donationId: uuid, action: z.enum(["publish", "cancel", "close", "complete"]) });

export const attachImagesSchema = z.object({ donationId: uuid, paths: z.array(z.string().max(400)).min(1).max(6) });

export const createClaimSchema = z.object({
  donationId: uuid,
  recipientOrgId: uuid,
  quantity: qty,
  note: trimmed(500),
  idempotencyKey: idemKey,
});

export const respondClaimSchema = z.object({
  claimId: uuid,
  accept: z.boolean(),
  approvedQuantity: qty.nullable(),
  reason: trimmed(500).nullable(),
});

export const claimReasonSchema = z.object({ claimId: uuid, reason: trimmed(500).nullable() });

export const recordPickupSchema = z.object({ claimId: uuid, quantity: qty, notes: trimmed(1000), idempotencyKey: idemKey });

export const recordDistributionSchema = z.object({
  claimId: uuid,
  quantity: qty,
  recipientCount: z.coerce.number().int().min(0).max(100000).nullable(),
  notes: trimmed(1000),
  idempotencyKey: idemKey,
});

export const decideVerificationSchema = z.object({ applicationId: uuid, approve: z.boolean(), reason: trimmed(1000).nullable() });

export const moderateSchema = z.object({ reportId: uuid, action: z.enum(["hold", "release", "cancel", "dismiss"]), note: trimmed(500).nullable() });

export const reportListingSchema = z.object({
  donationId: uuid,
  reason: z.enum(["unsafe-food", "suspicious-listing", "dispute", "no-show"]),
  details: z.string().trim().min(5, "Add a few words about what happened.").max(1000),
});

export function firstIssue(err: z.ZodError) {
  return err.issues[0]?.message ?? "Check the form and try again.";
}
