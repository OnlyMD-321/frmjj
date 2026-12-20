/**
 * Fetch every Moroccan (MAR) competitor profile from the public JJIF ranking
 * on Sportdata and save it to prisma/data/sportdata-mar.json.
 *
 *   npm run sportdata:fetch
 *
 * Read-only on Sportdata (one request every ~600 ms, with retries). Kept: the name as
 * published, the Sportdata id and each result (date, event, host country,
 * category, rank). Not kept: photos. Sportdata publishes no birth date and
 * no club; those are entered by the club when it adds the athlete.
 *
 * Duo and Show results are published under a pair profile with no results of
 * its own, so they are read from the event result pages instead, where the
 * two partners appear in separate columns (EVENT_IDS below).
 * Load the file into the database with `npm run sportdata:import`.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE =
  "https://setopen.sportdata.org/jjifranking/ranking_main_competitor.php";
const COUNTRY = "MAR";
const DELAY_MS = 600;
const EVENT_URL =
  "https://setopen.sportdata.org/jjifranking/ranking_event_results.php";
/** JJIF ranking events with Moroccan competitors (2017–2026). Add new ones here. */
const EVENT_IDS = [
  9, 7, 12, 16, 15, 18, 19, 21, 29, 33, 34, 39, 40, 62, 63, 79, 104, 132, 165,
];

export interface SportdataResult {
  date: string; // YYYY-MM-DD
  event: string;
  hostCountry: string | null;
  eventType: string;
  category: string;
  rank: number | null;
  wins: number | null;
  partner?: string; // Duo / Show only: the other member of the pair
  eventId?: number; // Duo / Show only: Sportdata event id
}
export interface SportdataDuoFile {
  eventId: number;
  date: string;
  event: string;
  category: string;
  rank: number | null;
  partnerA: string;
  partnerB: string;
  pairId: string | null;
}
export interface SportdataProfileFile {
  sportdataId: string;
  listName: string; // as in the country list, usually "LAST FIRST"
  cardName: string | null; // profile heading, usually "FIRST LAST"
  results: SportdataResult[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const text = (s: string) =>
  s
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;?/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

async function get(url: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (FRMJJ results import)" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      if (attempt >= 6) throw e;
      await sleep(3000 * attempt);
    }
  }
}

function parseList(html: string): { id: string; name: string }[] {
  const out: { id: string; name: string }[] = [];
  const re =
    /<option value="([^"]+)"\s*>([^<]+?)\s*\(ID:\s*([^)]+)\)<\/option>/g;
  for (const m of html.matchAll(re))
    out.push({ id: m[3].trim(), name: text(m[2]) });
  return out;
}

function parseProfile(html: string): {
  cardName: string | null;
  results: SportdataResult[];
} {
  const cardName = html.match(/<figcaption>[\s\S]*?<h2>([^<]+)<\/h2>/)?.[1];
  const results: SportdataResult[] = [];
  for (const row of html.split(/<tr[ >]/)) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(
      (m) => m[1],
    );
    if (cells.length < 9 || !/^\d{4}-\d{2}-\d{2}$/.test(text(cells[0])))
      continue;
    const eventCell = text(cells[2]);
    const rank = Number(text(cells[6]));
    const wins = Number(text(cells[7]));
    results.push({
      date: text(cells[0]),
      hostCountry:
        cells[1].match(/world48\/([A-Z]{3})\.png/)?.[1] ??
        eventCell.match(/\(([A-Z]{3})\)\s*$/)?.[1] ??
        null,
      event: eventCell.replace(/\s*\([A-Z]{3}\)\s*$/, ""),
      eventType: text(cells[3]),
      category: text(cells[4]),
      rank: Number.isFinite(rank) && rank > 0 ? rank : null,
      wins: Number.isFinite(wins) ? wins : null,
    });
  }
  return { cardName: cardName ? text(cardName) : null, results };
}

/** Moroccan Duo / Show rows of one event result page. */
function parseEventDuos(html: string, eventId: number): SportdataDuoFile[] {
  const head = [...html.matchAll(/newsheader_eventhead">([^<]*)</g)]
    .map((m) => text(m[1]))
    .find((t) => /, \d{4}-\d{2}-\d{2}$/.test(t));
  if (!head) return [];
  const date = head.slice(-10);
  const event = head.slice(0, -12);
  const out: SportdataDuoFile[] = [];
  for (const tr of html.split(/<tr class="dctabrow/).slice(1)) {
    const cells = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) =>
      text(m[1]),
    );
    if (cells.length < 5 || !/ (DUO|SHOW) /.test(` ${cells[0]} `)) continue;
    if (tr.match(/ranking_country=([A-Z]{3})/)?.[1] !== COUNTRY) continue;
    const rank = Number(cells[1]);
    out.push({
      eventId,
      date,
      event,
      category: cells[0],
      rank: Number.isFinite(rank) && rank > 0 ? rank : null,
      partnerA: cells[2],
      partnerB: cells[3],
      pairId: tr.match(/ranking_competitor=([^&"]+)/)?.[1] ?? null,
    });
  }
  return out;
}

async function main() {
  const list = parseList(
    await get(`${BASE}?ranking_country=${COUNTRY}&hidemenu=true`),
  );
  if (list.length === 0)
    throw new Error(
      "No competitors found — the Sportdata page layout may have changed.",
    );
  console.info(
    `${list.length} ${COUNTRY} profiles listed. Fetching each profile…`,
  );

  const profiles: SportdataProfileFile[] = [];
  for (const [i, c] of list.entries()) {
    await sleep(DELAY_MS);
    const html = await get(
      `${BASE}?ranking_country=${COUNTRY}&ranking_competitor=${encodeURIComponent(c.id)}&hidemenu=true`,
    );
    const { cardName, results } = parseProfile(html);
    profiles.push({ sportdataId: c.id, listName: c.name, cardName, results });
    if ((i + 1) % 25 === 0) console.info(`  ${i + 1}/${list.length}`);
  }

  console.info(`Reading Duo / Show results from ${EVENT_IDS.length} events…`);
  const duos: SportdataDuoFile[] = [];
  for (const id of EVENT_IDS) {
    await sleep(DELAY_MS);
    duos.push(...parseEventDuos(await get(`${EVENT_URL}?eventid=${id}`), id));
  }

  const file = join(process.cwd(), "prisma/data/sportdata-mar.json");
  writeFileSync(
    file,
    JSON.stringify(
      {
        source: `Sportdata — JJIF Ranking, public competitor profiles, country ${COUNTRY} (${BASE})`,
        fetchedOn: new Date().toISOString().slice(0, 10),
        profiles,
        duos,
      },
      null,
      1,
    ),
  );
  const withResults = profiles.filter((p) => p.results.length > 0).length;
  console.info(
    `Saved ${profiles.length} profiles (${withResults} with results) and ${duos.length} Duo / Show results to ${file}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
