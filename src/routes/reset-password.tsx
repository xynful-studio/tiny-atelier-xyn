import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — Tiny Atelier" },
      { name: "description", content: "Set a new password for your collector account." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Choose a new password — Tiny Atelier" },
      { property: "og:description", content: "Set a new password for your collector account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // The emailed link carries type=recovery; the session it creates lets the player set a new password.
    const fromLink = window.location.hash.includes("type=recovery");
    supabase.auth.getSession().then(({ data }) => {
      setState(data.session || fromLink ? (data.session ? "ready" : "invalid") : "invalid");
    });
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      toast.error("Your password needs at least 8 characters.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password updated.");
    navigate({ to: "/pack" });
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
        <h1 className="font-display text-3xl">Choose a new password</h1>
        {state === "checking" && <p className="mt-4 text-sm text-muted-foreground">One moment…</p>}
        {state === "invalid" && (
          <>
            <p className="mt-4 text-sm text-muted-foreground">
              This reset link has expired or was already used.
            </p>
            <Button asChild variant="secondary" className="mt-6 w-full">
              <Link to="/auth">Back to sign in</Link>
            </Button>
          </>
        )}
        {state === "ready" && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              Save password
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
