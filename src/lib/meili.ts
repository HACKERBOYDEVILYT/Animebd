import { Meilisearch } from "meilisearch";
import { env } from "./env";
import { createLogger } from "./logger";

const log = createLogger("meili");

export const TITLES_INDEX = "titles";

export const meili = new Meilisearch({
  host: env.MEILISEARCH_HOST,
  apiKey: env.MEILISEARCH_KEY || undefined
});

export type SearchDocument = {
  id: string;
  name: string;
  originalName: string;
  overview: string;
  year: number | null;
  rating: number | null;
  posterUrl: string;
  slug: string;
  isAdult: boolean;
  genres: string[];
  type: string;
  popularity: number;
};

let ensured = false;

export async function ensureIndex() {
  if (ensured) return;
  try {
    await meili.createIndex(TITLES_INDEX, { primaryKey: "id" }).catch(() => undefined);
    const index = meili.index(TITLES_INDEX);
    await index
      .updateSettings({
        searchableAttributes: ["name", "originalName", "overview", "genres"],
        filterableAttributes: ["isAdult", "genres", "type", "year"],
        sortableAttributes: ["popularity", "year", "rating"],
        rankingRules: ["words", "typo", "proximity", "attribute", "sort", "exactness"]
      })
      .catch(() => undefined);
    ensured = true;
  } catch (err) {
    log.warn("index setup skipped", { err: (err as Error).message });
  }
}

export async function indexTitles(docs: SearchDocument[]) {
  if (!docs.length) return;
  try {
    await ensureIndex();
    await meili.index(TITLES_INDEX).addDocuments(docs);
  } catch (err) {
    log.warn("index failed", { count: docs.length, err: (err as Error).message });
  }
}

export async function removeTitle(id: string) {
  try {
    await meili.index(TITLES_INDEX).deleteDocument(id);
  } catch (err) {
    log.warn("delete failed", { id, err: (err as Error).message });
  }
}

export async function searchTitles(
  query: string,
  opts: { limit?: number; offset?: number; isAdult?: boolean } = {}
) {
  await ensureIndex();
  const filter =
    opts.isAdult === undefined ? "" : `isAdult = ${opts.isAdult ? "true" : "false"}`;
  const res = await meili.index(TITLES_INDEX).search<SearchDocument>(query, {
    limit: opts.limit ?? 24,
    offset: opts.offset ?? 0,
    filter: filter || undefined
  });
  return res;
}
