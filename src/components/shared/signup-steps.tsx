import { cn } from "@/lib/utils";

/* The real order of signing up: the account is created first (step 2), the email
   is confirmed (step 3), and organization details are added after signing in
   (step 4), because organizations and documents can only be saved for a signed-in user. */
export const SIGNUP_STEPS = ["Organization type", "Your account", "Confirm email", "Organization details"];

export function SignupSteps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol className="mt-6 flex gap-2" aria-label={`Step ${current} of ${SIGNUP_STEPS.length}`}>
      {SIGNUP_STEPS.map((s, i) => (
        <li key={s} className="flex flex-1 flex-col gap-1.5" aria-current={i + 1 === current ? "step" : undefined}>
          <span className={cn("h-1.5 rounded-full", i + 1 <= current ? "bg-brand-500" : "bg-muted")} />
          <span className={cn("text-[11px] font-medium leading-tight", i + 1 === current ? "text-foreground" : "text-muted-foreground")}>{s}</span>
        </li>
      ))}
    </ol>
  );
}
