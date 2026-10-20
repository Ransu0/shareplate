"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FileUp, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect, Textarea } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/browser";
import { DOCUMENT_TYPES, checkFile } from "@/lib/file-signature";
import { registerOrganization } from "@/server/actions/organizations";
import { SignupSteps } from "@/components/shared/signup-steps";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = ["application/pdf", "image/jpeg", "image/png"];

export function OnboardingForm({ userId, initialType, contactName }: { userId: string; initialType: "donor" | "recipient"; contactName: string }) {
  const router = useRouter();
  const [type, setType] = useState<"donor" | "recipient" | "both">(initialType);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const addFiles = async (list: FileList | null) => {
    setError(null);
    const picked = Array.from(list ?? []);
    for (const f of picked) {
      const check = ALLOWED.includes(f.type) ? await checkFile(f, DOCUMENT_TYPES, MAX_BYTES) : { ok: false as const, reason: "isn't a PDF, JPG or PNG" };
      if (!check.ok) return setError(`${f.name} ${check.reason}. Use a PDF, JPG or PNG under 10 MB.`);
    }
    setFiles((cur) => [...cur, ...picked].slice(0, 5));
  };

  const submit = (form: HTMLFormElement) => {
    setError(null);
    const fd = new FormData(form);
    start(async () => {
      // 1. Upload documents to the private bucket under "<user id>/" (storage policy enforces this).
      const supabase = createClient();
      const paths: string[] = [];
      for (const file of files) {
        setStatus(`Uploading ${file.name}…`);
        const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
        const path = `${userId}/${crypto.randomUUID()}-${safe}`;
        const { error: upErr } = await supabase.storage.from("verification-documents").upload(path, file, { contentType: file.type, upsert: false });
        if (upErr) {
          setStatus(null);
          return setError(`Couldn't upload ${file.name}. Try again.`);
        }
        paths.push(path);
      }
      // 2. Create the organization, owner membership and verification application in one transaction.
      setStatus("Submitting…");
      const res = await registerOrganization({
        name: fd.get("name"), type, city: fd.get("city"), barangay: fd.get("barangay"), about: fd.get("about"),
        address: fd.get("address"), contactName: fd.get("contactName"), contactPhone: fd.get("contactPhone"), documentPaths: paths,
      });
      setStatus(null);
      if (!res.ok) return setError(res.error);
      router.push(res.data.home);
      router.refresh();
    });
  };

  return (
    <div>
      <h1 className="text-2xl font-bold">Set up your organization</h1>
      <p className="mt-1 text-sm text-muted-foreground">An administrator reviews these details before you can publish listings or request food.</p>
      <SignupSteps current={4} />

      <form className="mt-8 space-y-4" onSubmit={(e) => { e.preventDefault(); submit(e.currentTarget); }}>
        <div className="space-y-1.5">
          <Label htmlFor="otype">Organization type</Label>
          <NativeSelect id="otype" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
            <option value="donor">Donor: we have surplus food</option>
            <option value="recipient">Recipient: we feed people in need</option>
            <option value="both">Both</option>
          </NativeSelect>
        </div>
        <div className="space-y-1.5"><Label htmlFor="oname">{type === "donor" ? "Business name" : "Organization name"}</Label><Input id="oname" name="name" required minLength={2} maxLength={160} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="city">City</Label>
            <NativeSelect id="city" name="city" defaultValue="Davao City">
              <option>Davao City</option><option>Tagum City</option><option>Panabo City</option><option>Island Garden City of Samal</option><option>Digos City</option>
            </NativeSelect>
          </div>
          <div className="space-y-1.5"><Label htmlFor="brgy">Barangay</Label><Input id="brgy" name="barangay" required maxLength={80} /></div>
        </div>
        <div className="space-y-1.5"><Label htmlFor="about">About (shown publicly)</Label><Textarea id="about" name="about" maxLength={600} className="min-h-16" placeholder={type === "donor" ? "What you usually donate and when" : "Who you serve and how many"} /></div>
        <div className="space-y-1.5"><Label htmlFor="addr">Street address (private)</Label><Input id="addr" name="address" maxLength={300} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="cname">Contact person</Label><Input id="cname" name="contactName" defaultValue={contactName} maxLength={120} /></div>
          <div className="space-y-1.5"><Label htmlFor="cphone">Contact number</Label><Input id="cphone" name="contactPhone" type="tel" maxLength={30} placeholder="09xx xxx xxxx" /></div>
        </div>

        <div className="space-y-1.5">
          <Label>Verification documents</Label>
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center hover:bg-muted">
            <FileUp className="size-6 text-brand-500" />
            <span className="text-sm font-medium">Upload {type === "donor" ? "business permit" : "SEC / DSWD registration"}</span>
            <span className="text-xs text-muted-foreground">PDF, JPG or PNG up to 10 MB · stored privately</span>
            <input type="file" accept=".pdf,image/png,image/jpeg" multiple className="sr-only" onChange={(e) => addFiles(e.target.files)} />
          </label>
          {files.length > 0 && (
            <ul className="space-y-1.5">
              {files.map((f, i) => (
                <li key={f.name + i} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                  <span className="truncate">{f.name}</span>
                  <button type="button" aria-label={`Remove ${f.name}`} className="cursor-pointer text-muted-foreground hover:text-tomato" onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))}><X className="size-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {error && <p className="rounded-lg bg-[#fdeeea] p-3 text-sm text-[#8f2f1a]" role="alert">{error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} {status ?? "Submit for verification"}
        </Button>
      </form>
    </div>
  );
}
