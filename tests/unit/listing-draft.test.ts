import { describe, expect, it, vi } from "vitest";
import { buildUserMessage, generateListingDraft, parseDraft, type ListingFacts } from "@/server/ai/listing-draft";

const facts: ListingFacts = {
  title: "Pandesal & Cheese Rolls",
  category: "bakery",
  quantity: 20,
  unit: "packs",
  storage: "room-temp",
  allergens: ["wheat", "milk"],
  donorNotes: "",
};
const good = "Soft pandesal and cheese rolls from this morning's bake, packed in paper bags and ready for collection.";
const reply = (text: string, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify({ content: [{ type: "text", text }] }), { status }));

describe("buildUserMessage", () => {
  it("sends only food facts, never quantities or contact details", () => {
    const msg = JSON.parse(buildUserMessage(facts));
    expect(Object.keys(msg).sort()).toEqual(["category", "storage", "title"]);
  });
});

describe("parseDraft", () => {
  it("accepts a plain description and appends the donor's allergens", () => {
    expect(parseDraft(JSON.stringify({ description: good }), facts)).toEqual({ ok: true, description: `${good} Contains: wheat, milk.` });
  });
  it("finds the JSON even with extra text around it", () => {
    expect(parseDraft(`Here you go:\n{"description": "${good}"}`, facts).ok).toBe(true);
  });
  it("rejects malformed or too-short output", () => {
    expect(parseDraft("not json", facts)).toEqual({ ok: false, reason: "invalid_output" });
    expect(parseDraft('{"description": "Bread."}', facts)).toEqual({ ok: false, reason: "invalid_output" });
    expect(parseDraft('{"text": "wrong key"}', facts)).toEqual({ ok: false, reason: "invalid_output" });
  });
  it.each([
    "Freshly baked pandesal that is safe to eat and ready for your kitchen today.",
    "Certified halal bread rolls packed in paper bags, ready for collection.",
    "Allergen-free bread rolls, packed in paper bags and ready for collection.",
    "Pandesal rolls packed in paper bags. Call 0917 123 4567 to arrange pickup.",
    "Pandesal rolls packed in paper bags. See www.example.com for details.",
    "Twenty packs? No: 25 packs of pandesal rolls packed in paper bags for you.",
  ])("rejects unsupported claims, contact details and invented numbers: %s", (d) => {
    expect(parseDraft(JSON.stringify({ description: d }), facts)).toEqual({ ok: false, reason: "unsupported_claim" });
  });
});

describe("generateListingDraft", () => {
  const opts = { apiKey: "test-key", model: "test-model" };

  it("calls the provider from the server with the key in a header", async () => {
    const fetchImpl = reply(JSON.stringify({ description: good }));
    const res = await generateListingDraft(facts, { ...opts, fetchImpl });
    expect(res.ok).toBe(true);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent");
    expect((init.headers as Record<string, string>)["x-api-key"]).toBe("test-key");
    expect(JSON.parse(init.body as string).model).toBe("test-model");
  });
  it("maps provider rate limits and errors", async () => {
    expect(await generateListingDraft(facts, { ...opts, fetchImpl: reply("", 429) })).toEqual({ ok: false, reason: "rate_limited_by_provider" });
    expect(await generateListingDraft(facts, { ...opts, fetchImpl: reply("", 500) })).toEqual({ ok: false, reason: "provider_error" });
    const throwing = vi.fn(async () => { throw new TypeError("network down"); });
    expect(await generateListingDraft(facts, { ...opts, fetchImpl: throwing })).toEqual({ ok: false, reason: "provider_error" });
  });
  it("times out instead of hanging", async () => {
    const hang = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
    }));
    expect(await generateListingDraft(facts, { ...opts, fetchImpl: hang as unknown as typeof fetch, timeoutMs: 20 })).toEqual({ ok: false, reason: "timeout" });
  });
  it("rejects a provider reply that fails validation", async () => {
    expect(await generateListingDraft(facts, { ...opts, fetchImpl: reply('{"description": "Safe, inspected and certified rolls for everyone."}') }))
      .toEqual({ ok: false, reason: "unsupported_claim" });
  });
});
