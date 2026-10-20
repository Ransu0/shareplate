"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { CheckCircle2, ImagePlus, Loader2, Sparkles, Wand2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Input, Label, NativeSelect, Textarea } from "@/components/ui/primitives";
import { FoodArt } from "@/components/shared/food-art";
import { CATEGORIES } from "@/lib/categories";
import { createClient } from "@/lib/supabase/browser";
import { attachDonationImages, createDonation } from "@/server/actions/donations";
import type { CategorySlug, StorageRequirement, Unit } from "@/types/domain";
import { cn } from "@/lib/utils";
import { PHOTO_TYPES as PHOTO_SIGNATURES, checkFile } from "@/lib/file-signature";

const ALLERGENS = ["wheat", "milk", "eggs", "soy", "peanuts", "tree nuts", "fish", "shellfish"];
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** "YYYY-MM-DDTHH:mm" in the browser's local time, for datetime-local inputs. */
function localInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export interface ListingFormDefaults { orgId: string; orgName: string; verified: boolean; pickupArea: string; address: string; contactName: string; contactPhone: string }

export function ListingForm({ defaults }: { defaults: ListingFormDefaults }) {
  const initial = useMemo(() => {
    const now = new Date();
    now.setMinutes(0, 0, 0);
    return { start: localInput(new Date(now.getTime() + 36e5)), end: localInput(new Date(now.getTime() + 7 * 36e5)), prep: localInput(new Date(now.getTime() - 2 * 36e5)) };
  }, []);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CategorySlug>("bakery");
  const [qty, setQty] = useState(10);
  const [unit, setUnit] = useState<Unit>("packs");
  const [storage, setStorage] = useState<StorageRequirement>("room-temp");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [desc, setDesc] = useState("");
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [prep, setPrep] = useState(initial.prep);
  const [area, setArea] = useState(defaults.pickupArea);
  const [address, setAddress] = useState(defaults.address);
  const [contactName, setContactName] = useState(defaults.contactName);
  const [contactPhone, setContactPhone] = useState(defaults.contactPhone);
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saved, setSaved] = useState<null | { id: string; published: boolean; photoWarning?: string }>(null);
  const [pending, startTransition] = useTransition();
  const [ai, setAi] = useState<{ state: "idle" | "loading" } & { generationId: string | null; note: string | null }>({ state: "idle", generationId: null, note: null });
  const [reviewed, setReviewed] = useState(false);

  /* Template suggestion built from the facts entered above: the non-AI fallback. */
  const suggest = () => {
    const cat = CATEGORIES.find((c) => c.slug === category)!.name.toLowerCase();
    const keep = { "room-temp": "at room temperature", chilled: "chilled", frozen: "frozen", "hot-holding": "hot (above 60 °C)" }[storage];
    setDesc(
      `${title || "Surplus food"} from today: ${qty} ${unit} available (${cat}). Packed and ready for collection; keep ${keep} and serve the same day.` +
        (allergens.length ? ` Contains: ${allergens.join(", ")}.` : " No known allergens declared.")
    );
  };

  /* AI draft from the server route. Only food facts are sent; the donor reviews the result. */
  const draftWithAi = async () => {
    if (title.trim().length < 3) return setError("Add a title first so the draft has something to describe.");
    setError(null);
    setAi((a) => ({ ...a, state: "loading", note: null }));
    try {
      const res = await fetch("/api/ai/listing-draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orgId: defaults.orgId, facts: { title, category, quantity: qty, unit, storage, allergens, donorNotes: "" } }),
      });
      const body = (await res.json()) as { ok: true; description: string; generationId: string } | { ok: false; code: string; error: string };
      if (body.ok) {
        setDesc(body.description);
        setReviewed(false);
        setAi({ state: "idle", generationId: body.generationId, note: null });
      } else if (body.code === "ai_unavailable") {
        suggest();
        setAi({ state: "idle", generationId: null, note: "AI drafts aren't set up yet, so this is a template built from your details." });
      } else {
        setAi({ state: "idle", generationId: null, note: body.error });
      }
    } catch {
      setAi({ state: "idle", generationId: null, note: "Couldn't reach the AI service. Write the description yourself or use the template." });
    }
  };

  const toggle = (a: string) => setAllergens((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]));
  const addPhotos = async (list: FileList | null) => {
    const picked = Array.from(list ?? []);
    for (const f of picked) {
      const check = PHOTO_TYPES.includes(f.type) ? await checkFile(f, PHOTO_SIGNATURES, 5 * 1024 * 1024) : { ok: false as const, reason: "isn't a JPG, PNG or WebP" };
      if (!check.ok) return setError(`${f.name} ${check.reason}. Use a JPG, PNG or WebP under 5 MB.`);
    }
    setError(null);
    setPhotos((cur) => [...cur, ...picked].slice(0, 6));
  };

  const submit = (publish: boolean) => {
    setError(null);
    if (title.trim().length < 3) return setError("Give the listing a title (at least 3 characters).");
    if (publish && !desc.trim()) return setError("Add a short description before publishing.");
    if (publish && ai.generationId && !reviewed) return setError("Tick the box to confirm you've checked the AI draft.");
    if (new Date(end) <= new Date(start)) return setError("The pickup deadline must be after the window opens.");

    startTransition(async () => {
      setStatus(publish ? "Publishing…" : "Saving…");
      const res = await createDonation({
        orgId: defaults.orgId, title, description: desc, category, quantity: qty, unit,
        preparedAt: prep ? new Date(prep).toISOString() : null, windowStart: new Date(start).toISOString(), deadline: new Date(end).toISOString(),
        storage, allergens, pickupArea: area, pickupAddress: address, contactName, contactPhone, handlingNotes: notes, publish,
        aiGenerationId: ai.generationId && reviewed ? ai.generationId : null,
      });
      if (!res.ok) { setStatus(null); return setError(res.error); }

      let photoWarning: string | undefined;
      if (photos.length) {
        setStatus("Uploading photos…");
        const supabase = createClient();
        const paths: string[] = [];
        for (const file of photos) {
          const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
          const path = `${res.data.id}/${crypto.randomUUID()}.${ext}`;
          const { error: upErr } = await supabase.storage.from("donation-images").upload(path, file, { contentType: file.type });
          if (!upErr) paths.push(path);
        }
        if (paths.length < photos.length) photoWarning = "The listing was saved, but some photos didn't upload.";
        if (paths.length) {
          const att = await attachDonationImages({ donationId: res.data.id, paths });
          if (!att.ok) photoWarning = "The listing was saved, but the photos couldn't be attached.";
          else if (att.data.rejected) photoWarning = `The listing was saved. ${att.data.rejected} photo${att.data.rejected > 1 ? "s weren't" : " wasn't"} a real image file and ${att.data.rejected > 1 ? "were" : "was"} removed.`;
        }
      }
      setStatus(null);
      setSaved({ id: res.data.id, published: publish, photoWarning });
    });
  };

  if (saved)
    return (
      <Card className="mx-auto max-w-lg p-10 text-center">
        <CheckCircle2 className="mx-auto mb-3 size-12 text-brand-500" />
        <h2 className="text-lg font-semibold">{saved.published ? "Listing published" : "Draft saved"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {saved.published ? "Verified recipients can request it now." : "Publish it from My Listings when you're ready."}
        </p>
        {saved.photoWarning && <p className="mt-3 text-sm text-[#9a6200]">{saved.photoWarning}</p>}
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" asChild><Link href={`/listings/${saved.id}`}>View listing</Link></Button>
          <Button asChild><Link href="/donor/listings">Go to My Listings</Link></Button>
        </div>
      </Card>
    );

  return (
    <form className="grid gap-6 lg:grid-cols-[1fr_320px]" onSubmit={(e) => { e.preventDefault(); submit(true); }}>
      <div className="min-w-0 space-y-6">
        <Card className="space-y-5 p-6">
          <h2 className="font-semibold">What are you donating?</h2>
          <div className="space-y-1.5"><Label htmlFor="title">Title</Label><Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Pandesal & Cheese Rolls" maxLength={120} required /></div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="cat">Category</Label>
              <NativeSelect id="cat" value={category} onChange={(e) => setCategory(e.target.value as CategorySlug)}>
                {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1.5"><Label htmlFor="qty">Quantity</Label><Input id="qty" type="number" min={0.1} step="any" value={Number.isNaN(qty) ? "" : qty} onChange={(e) => setQty(e.target.valueAsNumber)} /></div>
            <div className="space-y-1.5">
              <Label htmlFor="unit">Unit</Label>
              <NativeSelect id="unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
                {(["servings", "kg", "packs", "liters", "pieces"] as Unit[]).map((u) => <option key={u}>{u}</option>)}
              </NativeSelect>
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="desc">Description</Label>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => { suggest(); setAi({ state: "idle", generationId: null, note: null }); }}><Wand2 /> Use template</Button>
                <Button type="button" size="sm" variant="secondary" onClick={draftWithAi} disabled={ai.state === "loading"}>
                  {ai.state === "loading" ? <Loader2 className="animate-spin" /> : <Sparkles />} Draft with AI
                </Button>
              </div>
            </div>
            <Textarea id="desc" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={2000} placeholder="What's included, how it's packed, anything the recipient should know…" className={cn(ai.generationId && "border-brand-300 bg-brand-50/40")} />
            {ai.note && <p className="text-xs text-[#9a6200]" role="status">{ai.note}</p>}
            {ai.generationId ? (
              <label className="flex items-start gap-2 rounded-lg bg-brand-50 p-3 text-xs text-brand-800">
                <input id="ai-reviewed" type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} className="mt-0.5 accent-[var(--brand-600)]" />
                <span><span className="font-semibold">AI draft. Please check it.</span> I confirm the description matches the food I&apos;m donating. AI can&apos;t confirm food is safe.</span>
              </label>
            ) : (
              <p className="text-[11px] text-muted-foreground">You are responsible for the facts in your listing.</p>
            )}
          </div>
        </Card>

        <Card className="space-y-5 p-6">
          <h2 className="font-semibold">Pickup & safety</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="start">Pickup opens</Label><Input id="start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} required /></div>
            <div className="space-y-1.5"><Label htmlFor="end">Pickup deadline</Label><Input id="end" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} required /></div>
            <div className="space-y-1.5">
              <Label htmlFor="storage">Storage</Label>
              <NativeSelect id="storage" value={storage} onChange={(e) => setStorage(e.target.value as StorageRequirement)}>
                <option value="room-temp">Room temperature</option><option value="chilled">Chilled</option><option value="frozen">Frozen</option><option value="hot-holding">Hot holding</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5"><Label htmlFor="prep">Prepared / packed at</Label><Input id="prep" type="datetime-local" value={prep} onChange={(e) => setPrep(e.target.value)} /></div>
          </div>
          <div className="space-y-2">
            <Label>Allergens (if known)</Label>
            <div className="flex flex-wrap gap-2">
              {ALLERGENS.map((a) => (
                <button type="button" key={a} aria-pressed={allergens.includes(a)} onClick={() => toggle(a)} className={cn("rounded-full border px-3 py-1.5 text-xs font-medium capitalize cursor-pointer", allergens.includes(a) ? "border-tomato bg-[#fdeeea] text-[#b23a20]" : "hover:bg-muted")}>{a}</button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="area">Pickup area (public)</Label><Input id="area" value={area} onChange={(e) => setArea(e.target.value)} maxLength={160} placeholder="Barangay, City" /></div>
          <div className="space-y-1.5"><Label htmlFor="addr">Exact address (shown only after you confirm a request)</Label><Input id="addr" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="cn">Contact person</Label><Input id="cn" value={contactName} onChange={(e) => setContactName(e.target.value)} maxLength={120} /></div>
            <div className="space-y-1.5"><Label htmlFor="cp">Contact number</Label><Input id="cp" type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} maxLength={30} /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="hn">Handling notes (private)</Label><Input id="hn" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} placeholder="e.g. Use the side door, bring a cooler" /></div>
        </Card>
      </div>

      <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card className="overflow-hidden">
          <label className="relative block h-40 cursor-pointer">
            {photos[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={URL.createObjectURL(photos[0])} alt="" className="size-full object-cover" />
            ) : (
              <FoodArt category={category} />
            )}
            <span className="absolute inset-x-3 bottom-3 flex items-center justify-center gap-2 rounded-lg bg-white/95 py-2 text-xs font-semibold shadow-sm"><ImagePlus className="size-4" /> Add photos (JPG/PNG, 5 MB)</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" multiple onChange={(e) => addPhotos(e.target.files)} />
          </label>
          {photos.length > 0 && (
            <ul className="space-y-1 border-t p-3">
              {photos.map((f, i) => (
                <li key={f.name + i} className="flex items-center justify-between text-xs">
                  <span className="truncate">{f.name}</span>
                  <button type="button" aria-label={`Remove ${f.name}`} className="cursor-pointer text-muted-foreground hover:text-tomato" onClick={() => setPhotos((cur) => cur.filter((_, j) => j !== i))}><X className="size-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Preview</p>
            <p className="mt-1 font-semibold">{title || "Untitled listing"}</p>
            <p className="text-xs text-muted-foreground">{qty || 0} {unit} · {defaults.orgName}</p>
          </div>
        </Card>
        {error && <p className="rounded-lg bg-[#fdeeea] p-3 text-sm text-[#8f2f1a]" role="alert">{error}</p>}
        <Button type="submit" className="w-full" size="lg" disabled={pending || !defaults.verified}>
          {pending && status?.startsWith("Publish") && <Loader2 className="animate-spin" />} {pending && status ? status : "Publish listing"}
        </Button>
        <Button type="button" className="w-full" variant="outline" disabled={pending} onClick={() => submit(false)}>Save as draft</Button>
        {!defaults.verified && <p className="text-center text-[11px] text-muted-foreground">Publishing unlocks after your organization is verified. You can save drafts now.</p>}
      </div>
    </form>
  );
}
