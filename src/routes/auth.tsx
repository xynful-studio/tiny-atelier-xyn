import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AvatarPicker } from "@/components/AvatarBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_AVATAR, type AvatarId } from "@/lib/avatars";
import { meQuery } from "@/lib/queries";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Tiny Atelier" },
      { name: "description", content: "Sign in or create your collector account." },
      { property: "og:title", content: "Sign in — Tiny Atelier" },
      { property: "og:description", content: "Sign in or create your collector account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

const HEADINGS: Record<Mode, string> = {
  signin: "Welcome back",
  signup: "Become a collector",
  forgot: "Reset your password",
};

function AuthPage() {
  const navigate = useNavigate();
  const { data: me } = useQuery(meQuery);
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<AvatarId>(DEFAULT_AVATAR);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          toast.error(
            error.code === "email_not_confirmed"
              ? "Please confirm your email first — check your inbox."
              : "That email and password don't match.",
          );
          return;
        }
        navigate({ to: "/pack" });
      } else if (mode === "signup") {
        const displayName = name.trim();
        if (displayName.length < 3 || displayName.length > 24) {
          toast.error("Your collector name needs 3 to 24 characters.");
          return;
        }
        if (password.length < 8) {
          toast.error("Your password needs at least 8 characters.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: displayName, avatar },
          },
        });
        if (error) {
          toast.error(error.message);
          return;
        }
        if (data.session) navigate({ to: "/pack" });
        else setNotice(`Check ${email} for a link to confirm your account, then sign in.`);
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) {
          toast.error("We couldn't send that email. Please try again in a moment.");
          return;
        }
        setNotice(`If ${email} has an account, a reset link is on its way.`);
      }
    } finally {
      setBusy(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setNotice(null);
  }

  if (me) {
    return (
      <div className="mx-auto max-w-sm px-4 py-24 text-center">
        <h1 className="font-display text-3xl">You're signed in</h1>
        <p className="mt-2 text-muted-foreground">Welcome, {me.displayName}.</p>
        <Button asChild className="mt-6">
          <Link to="/pack">Open today's pack</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
        <h1 className="font-display text-3xl">{HEADINGS[mode]}</h1>

        {notice ? (
          <div className="mt-4">
            <p role="status" className="text-sm text-muted-foreground">
              {notice}
            </p>
            <Button
              variant="secondary"
              className="mt-6 w-full"
              onClick={() => switchMode("signin")}
            >
              Back to sign in
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "signup" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="name">Collector name</Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={24}
                    required
                    autoComplete="nickname"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Avatar</Label>
                  <AvatarPicker value={avatar} onChange={setAvatar} />
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
            {mode !== "forgot" && (
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                />
              </div>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {mode === "signin"
                ? "Sign in"
                : mode === "signup"
                  ? "Create account"
                  : "Send reset link"}
            </Button>
          </form>
        )}

        {!notice && (
          <div className="mt-6 space-y-2 text-center text-sm text-muted-foreground">
            {mode === "signin" && (
              <>
                <p>
                  New here?{" "}
                  <button
                    type="button"
                    className="text-primary underline-offset-4 hover:underline"
                    onClick={() => switchMode("signup")}
                  >
                    Create an account
                  </button>
                </p>
                <p>
                  <button
                    type="button"
                    className="underline-offset-4 hover:underline"
                    onClick={() => switchMode("forgot")}
                  >
                    Forgot your password?
                  </button>
                </p>
              </>
            )}
            {mode !== "signin" && (
              <p>
                Already have an account?{" "}
                <button
                  type="button"
                  className="text-primary underline-offset-4 hover:underline"
                  onClick={() => switchMode("signin")}
                >
                  Sign in
                </button>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
