import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AvatarBadge, AvatarPicker } from "@/components/AvatarBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { meQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Your profile — Tiny Atelier" },
      { name: "description", content: "Change your collector name and avatar." },
      { property: "og:title", content: "Your profile — Tiny Atelier" },
      { property: "og:description", content: "Change your collector name and avatar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { userId } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("a1");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (me && !loaded) {
      setName(me.displayName);
      setAvatar(me.avatar);
      setLoaded(true);
    }
  }, [me, loaded]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: name.trim(), avatar })
        .eq("id", userId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profile saved.");
      queryClient.invalidateQueries({ queryKey: meQuery.queryKey });
    },
    onError: (error) => {
      const code = "code" in error ? error.code : "";
      toast.error(
        code === "23505"
          ? "Another collector already uses that name."
          : "Your profile couldn't be saved. Please try again.",
      );
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 3 || trimmed.length > 24) {
      toast.error("Your collector name needs 3 to 24 characters.");
      return;
    }
    save.mutate();
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
        <div className="flex items-center gap-4">
          <AvatarBadge avatar={avatar} className="size-14" />
          <div className="min-w-0">
            <h1 className="truncate font-display text-3xl">Your profile</h1>
            <p className="truncate text-sm text-muted-foreground">{me?.email}</p>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="profile-name">Collector name</Label>
            <Input
              id="profile-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={24}
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Avatar</Label>
            <AvatarPicker value={avatar} onChange={setAvatar} />
          </div>
          <Button type="submit" className="w-full" disabled={!loaded || save.isPending}>
            Save profile
          </Button>
        </form>
      </div>
    </div>
  );
}
