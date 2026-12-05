/**
 * Read every row of a table, however many there are.
 *
 * PostgREST answers one request with at most "Max rows" rows (1000 by
 * default on Supabase) and says nothing when it stops short, so a single
 * select("*") silently drops everything past the cap: stat events pass it
 * after a handful of scored matches, and every derived number goes wrong.
 *
 * The first request is the plain read the app always made, now also asking
 * for the table's total. A table that fits comes back exactly as before,
 * rows in the order the database gave them, which lists such as the teams
 * dropdown show as-is. Only a table that was cut short is read again: in id
 * order, a page at a time, each page starting after the last id seen,
 * until the total is reached. If the server sends no total, a full first
 * answer is taken as cut short, and the re-read stops at its first short
 * page.
 *
 * A refusal on any request throws. An empty or partial table would look
 * like real data to every caller (see readTable in supabase-store.ts).
 */
export type Row = Record<string, unknown>;

export interface PageAnswer {
  data: Row[] | null;
  error: { message: string; code?: string } | null;
  count?: number | null;
}

/**
 * The plain read with the table's total count, or one page in id order:
 * at most `limit` rows whose id is greater than `afterId` (from the start
 * when null).
 */
export type PageRequest =
  | { ordered: false }
  | { ordered: true; afterId: string | null; limit: number };

export type FetchPage = (request: PageRequest) => PromiseLike<PageAnswer>;

/** Rows per page in the re-read: Supabase's default "Max rows". */
export const PAGE_SIZE = 1000;

function rowsOf(table: string, answer: PageAnswer): Row[] {
  if (answer.error) {
    const { code, message } = answer.error;
    throw new Error(`Could not read ${table}${code ? ` [${code}]` : ""}: ${message}`);
  }
  return answer.data ?? [];
}

export async function readAllRows(
  table: string,
  fetchPage: FetchPage,
  pageSize: number = PAGE_SIZE,
): Promise<Row[]> {
  const plain = await fetchPage({ ordered: false });
  const firstRows = rowsOf(table, plain);
  const total = plain.count ?? null;
  if (total !== null ? firstRows.length >= total : firstRows.length < pageSize) {
    return firstRows;
  }

  const rows: Row[] = [];
  let afterId: string | null = null;
  for (;;) {
    const page = rowsOf(table, await fetchPage({ ordered: true, afterId, limit: pageSize }));
    rows.push(...page);
    if (page.length === 0) return rows;
    if (total !== null ? rows.length >= total : page.length < pageSize) return rows;
    const lastId = String(page[page.length - 1].id);
    if (lastId === afterId) {
      throw new Error(`Could not read ${table}: the server sent the same page twice`);
    }
    afterId = lastId;
  }
}
