import { createServerFn } from "@tanstack/react-start";

import { fetchCurrentSeason } from "./season.server";

export const getCurrentSeason = createServerFn({ method: "GET" }).handler(async () =>
  fetchCurrentSeason(),
);
