import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { burnDuplicateFor, buyExtraPackFor, openPackFor } from "./packs.server";

export const openDailyPack = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => openPackFor(context.userId));

export const openExtraPack = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => buyExtraPackFor(context.userId));

export const burnDuplicate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ cardId: z.uuid() }).parse(d))
  .handler(async ({ context, data }) => burnDuplicateFor(context.userId, data.cardId));
