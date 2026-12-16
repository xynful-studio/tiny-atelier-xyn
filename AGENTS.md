<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Game rules (pack size, rarity odds, daily reset) live as pure functions in `src/lib/game.ts`, tested in `src/test/game.test.ts`. Why: odds and limits must be testable without a database.
- Players never write `pack_openings` or `user_cards` from the browser; only server code (`src/lib/packs.server.ts`) inserts them after `requireSupabaseAuth`. Why: otherwise players could grant themselves cards.
- The daily limit is enforced by the unique `(user_id, opened_on)` row claimed before cards are rolled. Why: concurrent requests must not open two packs.
- Card visuals go through `TradingCard`; a card without `art_url` renders generated placeholder art from `CardArt`. Why: real art can replace placeholders per card without code changes.
- Signed-in pages live under `src/routes/_authenticated/`; public season data is read through `getCurrentSeason`. Why: one gate, and the home page stays server-rendered.
- Avatars are a fixed set of ids in `src/lib/avatars.ts`, validated again in the signup trigger. Why: no user uploads to moderate.
- Shard balance changes (burning a duplicate, buying an extra pack) run as single database functions (`burn_duplicate`, `buy_extra_pack`) callable only by server code; amounts come from `src/lib/game.ts`. Why: each change must be all-or-nothing, and players can update only their name and avatar on `profiles`.
- Extra packs are claimed in `extra_purchases` (unique per player per day), never in `pack_openings`. Why: an extra pack must not use up the daily claim or count as a first pack.
