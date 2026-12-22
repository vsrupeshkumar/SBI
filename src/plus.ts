import { z } from "zod";
export const features = {
  reminders: "Payment reminders for the family",
  policies: "Several policies in one calendar",
  review: "Monthly household review",
};
export const responseSchema = z
  .object({
    feature: z.enum(["reminders", "policies", "review"]),
    price: z.union([
      z.literal(0),
      z.literal(99),
      z.literal(199),
      z.literal(299),
    ]),
  })
  .strict();
export type Preference = z.infer<typeof responseSchema>;
