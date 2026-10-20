import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

const required = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "TEST_DONOR_EMAIL",
  "TEST_DONOR_PASSWORD",
  "TEST_DONOR_ORG_ID",
  "TEST_RECIPIENT_1_EMAIL",
  "TEST_RECIPIENT_1_PASSWORD",
  "TEST_RECIPIENT_1_ORG_ID",
  "TEST_RECIPIENT_2_EMAIL",
  "TEST_RECIPIENT_2_PASSWORD",
  "TEST_RECIPIENT_2_ORG_ID",
] as const;

const enabled = required.every((key) => Boolean(process.env[key]));
const run = enabled ? describe : describe.skip;

function client(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

async function signIn(supabase: SupabaseClient, email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

run("claim concurrency", () => {
  const donor = client();
  const recipient1 = client();
  const recipient2 = client();
  let donationId: string | null = null;

  beforeAll(async () => {
    await Promise.all([
      signIn(donor, process.env.TEST_DONOR_EMAIL!, process.env.TEST_DONOR_PASSWORD!),
      signIn(recipient1, process.env.TEST_RECIPIENT_1_EMAIL!, process.env.TEST_RECIPIENT_1_PASSWORD!),
      signIn(recipient2, process.env.TEST_RECIPIENT_2_EMAIL!, process.env.TEST_RECIPIENT_2_PASSWORD!),
    ]);
  });

  afterAll(async () => {
    if (donationId) {
      await donor.rpc("donor_update_donation_status", {
        p_donation: donationId,
        p_action: "cancel",
      });
    }
    await Promise.all([donor.auth.signOut(), recipient1.auth.signOut(), recipient2.auth.signOut()]);
  });

  it("allows only one of two simultaneous claims that together exceed stock", async () => {
    const now = Date.now();
    const { data, error } = await donor.rpc("create_donation", {
      p_org: process.env.TEST_DONOR_ORG_ID!,
      p_title: `Concurrency test ${new Date(now).toISOString()}`,
      p_description: "Automated P7 race-condition test fixture.",
      p_category: "packaged",
      p_quantity: 10,
      p_unit: "packs",
      p_prepared_at: new Date(now).toISOString(),
      p_window_start: new Date(now + 15 * 60_000).toISOString(),
      p_deadline: new Date(now + 2 * 60 * 60_000).toISOString(),
      p_storage: "room-temp",
      p_allergens: [],
      p_pickup_area: "P7 automated test",
      p_pickup_address: "Test only",
      p_contact_name: "P7 test",
      p_contact_phone: "",
      p_handling_notes: "Safe to cancel after the test.",
      p_publish: true,
    });

    expect(error).toBeNull();
    expect(typeof data).toBe("string");
    donationId = data as string;

    const key1 = `concurrency-r1-${randomUUID()}`;
    const key2 = `concurrency-r2-${randomUUID()}`;

    // These are two independent authenticated HTTP requests started together.
    const [first, second] = await Promise.all([
      recipient1.rpc("create_claim", {
        p_donation: donationId,
        p_recipient_org: process.env.TEST_RECIPIENT_1_ORG_ID!,
        p_quantity: 6,
        p_note: "Concurrency test recipient 1",
        p_idempotency_key: key1,
      }),
      recipient2.rpc("create_claim", {
        p_donation: donationId,
        p_recipient_org: process.env.TEST_RECIPIENT_2_ORG_ID!,
        p_quantity: 6,
        p_note: "Concurrency test recipient 2",
        p_idempotency_key: key2,
      }),
    ]);

    const results = [first, second];
    const successes = results.filter((result) => !result.error);
    const failures = results.filter((result) => result.error);

    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    expect(failures[0]!.error?.message).toBe("insufficient_quantity");

    const { data: claims, error: readError } = await donor
      .from("claims")
      .select("requested_quantity,status")
      .eq("donation_id", donationId);

    expect(readError).toBeNull();
    expect(claims).toHaveLength(1);
    expect(Number(claims?.[0]?.requested_quantity)).toBe(6);
  });
});
