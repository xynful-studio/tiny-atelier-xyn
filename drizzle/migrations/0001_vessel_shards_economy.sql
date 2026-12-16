ALTER TABLE public.profiles ADD COLUMN shards integer NOT NULL DEFAULT 0;
UPDATE public.profiles SET shards = 10;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_shards_not_negative CHECK (shards >= 0);

-- Players may edit only their name and avatar; the shard balance is server-only.
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (display_name, avatar) ON public.profiles TO authenticated;

CREATE TABLE public.extra_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  season_id uuid NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  opened_on date NOT NULL,
  cost integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, opened_on)
);
CREATE INDEX extra_purchases_season_id_idx ON public.extra_purchases (season_id);
GRANT SELECT ON public.extra_purchases TO authenticated;
GRANT ALL ON public.extra_purchases TO service_role;
ALTER TABLE public.extra_purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read their own extra purchases" ON public.extra_purchases
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

-- A collected card comes from a daily pack or from an extra pack.
ALTER TABLE public.user_cards ALTER COLUMN pack_opening_id DROP NOT NULL;
ALTER TABLE public.user_cards
  ADD COLUMN extra_purchase_id uuid REFERENCES public.extra_purchases(id) ON DELETE CASCADE;
CREATE INDEX user_cards_extra_purchase_id_idx ON public.user_cards (extra_purchase_id);
CREATE INDEX user_cards_user_card_idx ON public.user_cards (user_id, card_id);
ALTER TABLE public.user_cards
  ADD CONSTRAINT user_cards_one_source CHECK (num_nonnulls(pack_opening_id, extra_purchase_id) = 1);

-- Burns one duplicate copy and pays out shards, all or nothing.
CREATE FUNCTION public.burn_duplicate(p_user_id uuid, p_card_id uuid, p_shards integer)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_copies integer;
  v_balance integer;
BEGIN
  IF p_shards IS NULL OR p_shards <= 0 THEN
    RAISE EXCEPTION 'burn value must be positive';
  END IF;
  -- Locking the profile row makes this player's burns and purchases run one at a time.
  SELECT p.shards INTO v_balance FROM public.profiles p WHERE p.id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_owned');
  END IF;
  SELECT count(*) INTO v_copies FROM public.user_cards uc
    WHERE uc.user_id = p_user_id AND uc.card_id = p_card_id;
  IF v_copies = 0 THEN
    RETURN jsonb_build_object('status', 'not_owned');
  END IF;
  IF v_copies < 2 THEN
    RETURN jsonb_build_object('status', 'last_copy');
  END IF;
  DELETE FROM public.user_cards WHERE id = (
    SELECT uc.id FROM public.user_cards uc
    WHERE uc.user_id = p_user_id AND uc.card_id = p_card_id
    ORDER BY uc.obtained_at, uc.id LIMIT 1
  );
  UPDATE public.profiles p SET shards = p.shards + p_shards WHERE p.id = p_user_id
    RETURNING p.shards INTO v_balance;
  RETURN jsonb_build_object('status', 'burned', 'copies', v_copies - 1, 'shards', v_balance);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.burn_duplicate(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.burn_duplicate(uuid, uuid, integer) TO service_role;

-- Pays for one extra pack a day and adds its cards, all or nothing.
CREATE FUNCTION public.buy_extra_pack(
  p_user_id uuid, p_season_id uuid, p_day date, p_cost integer, p_card_ids uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_balance integer;
  v_purchase uuid;
BEGIN
  IF p_cost IS NULL OR p_cost <= 0 OR coalesce(array_length(p_card_ids, 1), 0) = 0 THEN
    RAISE EXCEPTION 'invalid extra pack';
  END IF;
  UPDATE public.profiles p SET shards = p.shards - p_cost
    WHERE p.id = p_user_id AND p.shards >= p_cost
    RETURNING p.shards INTO v_balance;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_enough');
  END IF;
  INSERT INTO public.extra_purchases (user_id, season_id, opened_on, cost)
    VALUES (p_user_id, p_season_id, p_day, p_cost)
    ON CONFLICT (user_id, opened_on) DO NOTHING
    RETURNING id INTO v_purchase;
  IF v_purchase IS NULL THEN
    UPDATE public.profiles p SET shards = p.shards + p_cost WHERE p.id = p_user_id;
    RETURN jsonb_build_object('status', 'already_bought');
  END IF;
  INSERT INTO public.user_cards (user_id, card_id, extra_purchase_id)
    SELECT p_user_id, c, v_purchase FROM unnest(p_card_ids) AS c;
  RETURN jsonb_build_object('status', 'opened', 'shards', v_balance);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.buy_extra_pack(uuid, uuid, date, integer, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.buy_extra_pack(uuid, uuid, date, integer, uuid[]) TO service_role;