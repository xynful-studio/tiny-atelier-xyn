CREATE TYPE public.card_rarity AS ENUM ('common', 'uncommon', 'rare', 'epic', 'legendary');

-- Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  avatar text NOT NULL DEFAULT 'a1',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_display_name_length CHECK (char_length(display_name) BETWEEN 3 AND 24)
);
CREATE UNIQUE INDEX profiles_display_name_lower_idx ON public.profiles (lower(display_name));
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read their own profile" ON public.profiles
  FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY "Players update their own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_name text;
  chosen_avatar text;
  attempt int := 0;
BEGIN
  base_name := btrim(coalesce(NEW.raw_user_meta_data->>'display_name', ''));
  IF char_length(base_name) < 3 THEN
    base_name := 'Collector';
  END IF;
  base_name := left(base_name, 24);
  chosen_avatar := coalesce(NEW.raw_user_meta_data->>'avatar', 'a1');
  IF chosen_avatar !~ '^a([1-9]|1[0-2])$' THEN
    chosen_avatar := 'a1';
  END IF;

  LOOP
    BEGIN
      INSERT INTO public.profiles (id, display_name, avatar)
      VALUES (
        NEW.id,
        CASE WHEN attempt = 0 AND base_name <> 'Collector' THEN base_name
             ELSE left(base_name, 18) || '-' || substr(md5(NEW.id::text || attempt::text), 1, 5) END,
        chosen_avatar
      );
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      attempt := attempt + 1;
      IF attempt > 5 THEN RAISE; END IF;
    END;
  END LOOP;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END; $$;
CREATE TRIGGER profiles_touch_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Seasons
CREATE TABLE public.seasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  tagline text NOT NULL DEFAULT '',
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seasons_dates CHECK (ends_on >= starts_on)
);
GRANT SELECT ON public.seasons TO anon, authenticated;
GRANT ALL ON public.seasons TO service_role;
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read seasons" ON public.seasons FOR SELECT TO anon, authenticated USING (true);

-- Cards
CREATE TABLE public.cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id uuid NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  number int NOT NULL,
  name text NOT NULL,
  artist_name text NOT NULL,
  rarity public.card_rarity NOT NULL,
  art_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season_id, number)
);
GRANT SELECT ON public.cards TO anon, authenticated;
GRANT ALL ON public.cards TO service_role;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read cards" ON public.cards FOR SELECT TO anon, authenticated USING (true);

-- Pack openings
CREATE TABLE public.pack_openings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  season_id uuid NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  opened_on date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, opened_on)
);
CREATE INDEX pack_openings_season_id_idx ON public.pack_openings (season_id);
GRANT SELECT ON public.pack_openings TO authenticated;
GRANT ALL ON public.pack_openings TO service_role;
ALTER TABLE public.pack_openings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read their own pack openings" ON public.pack_openings
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

-- Collected cards (duplicates are separate rows)
CREATE TABLE public.user_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  pack_opening_id uuid NOT NULL REFERENCES public.pack_openings(id) ON DELETE CASCADE,
  obtained_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_cards_user_obtained_idx ON public.user_cards (user_id, obtained_at DESC);
CREATE INDEX user_cards_card_id_idx ON public.user_cards (card_id);
CREATE INDEX user_cards_pack_opening_id_idx ON public.user_cards (pack_opening_id);
GRANT SELECT ON public.user_cards TO authenticated;
GRANT ALL ON public.user_cards TO service_role;
ALTER TABLE public.user_cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read their own cards" ON public.user_cards
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

-- Sample season
INSERT INTO public.seasons (id, slug, name, tagline, starts_on, ends_on) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'paper-garden', 'Paper Garden',
   'A sample season of pressed petals, ink and gold leaf.', '2026-12-01', '2027-02-28');

INSERT INTO public.cards (season_id, number, name, artist_name, rarity) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 1, 'Pressed Fern', 'Sample Artist', 'common'),
  ('00000000-0000-0000-0000-0000000000a1', 2, 'Ink Puddle', 'Sample Artist', 'common'),
  ('00000000-0000-0000-0000-0000000000a1', 3, 'Graphite Moth', 'Sample Artist', 'common'),
  ('00000000-0000-0000-0000-0000000000a1', 4, 'Teacup Moon', 'Sample Artist', 'common'),
  ('00000000-0000-0000-0000-0000000000a1', 5, 'Button Beetle', 'Sample Artist', 'common'),
  ('00000000-0000-0000-0000-0000000000a1', 6, 'Folded Crane', 'Sample Artist', 'common'),
  ('00000000-0000-0000-0000-0000000000a1', 7, 'Chalk Dandelion', 'Sample Artist', 'common'),
  ('00000000-0000-0000-0000-0000000000a1', 8, 'Thread Snail', 'Sample Artist', 'common'),
  ('00000000-0000-0000-0000-0000000000a1', 9, 'Stamp Sparrow', 'Sample Artist', 'common'),
  ('00000000-0000-0000-0000-0000000000a1', 10, 'Paper Poppy', 'Sample Artist', 'common'),
  ('00000000-0000-0000-0000-0000000000a1', 11, 'Watercolor Koi', 'Sample Artist', 'uncommon'),
  ('00000000-0000-0000-0000-0000000000a1', 12, 'Linocut Fox', 'Sample Artist', 'uncommon'),
  ('00000000-0000-0000-0000-0000000000a1', 13, 'Marbled Tide', 'Sample Artist', 'uncommon'),
  ('00000000-0000-0000-0000-0000000000a1', 14, 'Stitched Orchard', 'Sample Artist', 'uncommon'),
  ('00000000-0000-0000-0000-0000000000a1', 15, 'Collage Owl', 'Sample Artist', 'uncommon'),
  ('00000000-0000-0000-0000-0000000000a1', 16, 'Pastel Lantern', 'Sample Artist', 'uncommon'),
  ('00000000-0000-0000-0000-0000000000a1', 17, 'Gouache Heron', 'Sample Artist', 'rare'),
  ('00000000-0000-0000-0000-0000000000a1', 18, 'Midnight Greenhouse', 'Sample Artist', 'rare'),
  ('00000000-0000-0000-0000-0000000000a1', 19, 'Embroidered Comet', 'Sample Artist', 'rare'),
  ('00000000-0000-0000-0000-0000000000a1', 20, 'Stained Glass Iris', 'Sample Artist', 'rare'),
  ('00000000-0000-0000-0000-0000000000a1', 21, 'Gilded Peony', 'Sample Artist', 'epic'),
  ('00000000-0000-0000-0000-0000000000a1', 22, 'Opal Stag', 'Sample Artist', 'epic'),
  ('00000000-0000-0000-0000-0000000000a1', 23, 'Aurora Atelier', 'Sample Artist', 'epic'),
  ('00000000-0000-0000-0000-0000000000a1', 24, 'The Gold Leaf Garden', 'Sample Artist', 'legendary');