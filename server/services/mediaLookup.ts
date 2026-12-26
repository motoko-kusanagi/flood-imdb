import type {TitlePreview} from '@shared/types/Torrent';
import {z} from 'zod';

export type Media = {title: string; year: string; kind: 'movie' | 'series'};
export type Metadata = {score?: number; filmweb?: string; filmwebRating?: number; titlePreview?: TitlePreview};

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replaceAll('ł', 'l')
    .replaceAll('&', 'and')
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]/gu, '');

export function parseMedia(name: string): Media | undefined {
  if (
    !name ||
    name.length > 512 ||
    /^[.]/.test(name) ||
    /[/\\]|\b(?:ebook|audiobook|mp3|flac|pdf|epub|iso|exe|zip|rar|torrent)\b/i.test(name)
  )
    return;
  const clean = name
    .replace(/\.(mkv|mp4|avi|mov|wmv|m4v|ts|m2ts|mpg|mpeg|webm|flv|vob)$/i, '')
    .replace(/[._()[\] ]+/g, ' ')
    .trim();
  const episode = /\b(?:s\d{1,3}(?:e\d+)*|season\s*\d+|\d{1,2}x\d{2,3})\b/i.exec(clean);
  const titlePart = clean
    .slice(0, episode?.index)
    .split(/\b(?:2160p|1080[pi]|720p|480p|4k|blu[ -]?ray|web[ -]?(?:dl|rip)|[xh] ?26[45]|bdrip|dvdrip|uhd|hevc)\b/i)[0];
  const year = Array.from(titlePart.matchAll(/\b(18[89]\d|19\d\d|20\d\d)\b/g))
    .filter((m) => m.index > 0)
    .at(-1);
  if (!episode && !year && !/\.(mkv|mp4|avi|mov|wmv|m4v|mpg|mpeg|webm)$/i.test(name)) return;
  const title = titlePart.slice(0, year?.index).replace(/^[- ]+|[- ]+$/g, '');
  if (!normalize(title) || title.length > 180) return;
  return {title, year: year?.[0] ?? '', kind: episode ? 'series' : 'movie'};
}

export const mediaKey = (media: Media) => JSON.stringify([media.kind, normalize(media.title), media.year]);

const catalogOrigin = 'https://v3-cinemeta.strem.io';
const liveOrigin = 'https://cinemeta-live.strem.io';

async function get(url: string): Promise<unknown> {
  const options = {signal: AbortSignal.timeout(6000), redirect: 'manual' as const};
  let response = await fetch(url, options);
  const original = new URL(url);
  const live = liveOrigin + original.pathname + original.search;
  if (
    original.origin === catalogOrigin &&
    [301, 302, 307, 308].includes(response.status) &&
    response.headers.get('location') === live
  ) {
    await response.body?.cancel();
    response = await fetch(live, options);
  }
  if (!response.ok) throw new Error('Metadata request failed');
  return response.json();
}

const search = z.object({
  metas: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      releaseInfo: z.string().optional(),
      year: z.union([z.number(), z.string()]).optional(),
    }),
  ),
});
const details = z.object({
  meta: z.object({
    name: z.string().optional().catch(undefined),
    description: z.string().optional().catch(undefined),
    genres: z.array(z.string()).optional().catch(undefined),
    runtime: z.string().optional().catch(undefined),
    imdbRating: z.coerce.number().min(1).max(10).optional().catch(undefined),
  }),
});
const hits = z.object({
  searchHits: z.array(
    z.object({id: z.number().int().positive(), type: z.string(), matchedTitle: z.string().nullish()}),
  ),
});
const preview = z.object({
  entityName: z.string(),
  year: z.coerce.string(),
  title: z.object({title: z.string()}).nullish(),
  originalTitle: z.object({title: z.string()}).nullish(),
});

async function filmweb({title, kind, year}: Media, request: typeof get, imdbYear: Promise<string>) {
  const api = 'https://www.filmweb.pl/api/v1/';
  const type = kind === 'series' ? 'serial' : 'film';
  const results = hits.parse(await request(api + 'live/search?query=' + encodeURIComponent(title)));
  const ids = new Set(
    results.searchHits
      .slice(0, 12)
      .filter((h) => h.type === type && normalize(h.matchedTitle ?? '') === normalize(title))
      .map((h) => h.id),
  );
  // Ask for a year only to disambiguate yearless releases.
  if (!year && ids.size > 1) {
    year = await imdbYear;
    if (!year) return;
  }
  let incomplete = false;
  let path: string | undefined;
  for (const id of ids) {
    let item;
    try {
      item = preview.parse(await request(api + 'film/' + id + '/preview'));
    } catch {
      incomplete = true;
      continue;
    }
    if (item.entityName !== type || !/^\d{4}$/.test(item.year) || (year && item.year !== year)) continue;
    if (path) return;
    const slug = encodeURIComponent(item.title?.title || item.originalTitle?.title || title)
      .replaceAll('%20', '+')
      .replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
    path = '/' + type + '/' + slug + '-' + item.year + '-' + id;
  }
  if (incomplete) throw new Error('Filmweb candidate check incomplete');
  return path;
}

type LookupUpdate = (partial: Metadata) => void;

export async function resolveMedia(media: Media, request = get, update?: LookupUpdate) {
  const {title, kind} = media;
  let year = media.year;
  const result: Metadata = {};
  let failed = false;
  async function lookupImdb() {
    const api = catalogOrigin + '/';
    try {
      const catalog = search.parse(
        await request(api + 'catalog/' + kind + '/top/search=' + encodeURIComponent(title) + '.json'),
      );
      const matches = new Map<string, string>();
      const candidates = new Map<string, string>();
      for (const item of catalog.metas) {
        const start = String(item.releaseInfo || item.year || '').slice(0, 4);
        if ((year && year !== start) || !/^tt\d+$/.test(item.id)) continue;
        candidates.set(item.id, start);
        if (normalize(item.name) === normalize(title)) matches.set(item.id, start);
      }
      // A translated search result can have the original title on its detail page.
      const options = matches.size ? matches : candidates;
      if (options.size === 1) {
        const [id, start] = Array.from(options)[0];
        const route = '/meta/' + kind + '/' + id + '.json';
        const meta = details.parse(await request(catalogOrigin + route)).meta;
        let alternate: typeof meta | undefined;
        if (!meta.imdbRating || (!matches.size && normalize(meta.name ?? '') !== normalize(title))) {
          try {
            alternate = details.parse(await request(liveOrigin + route)).meta;
          } catch {
            failed = true;
          }
        }
        if (!matches.size && ![meta.name, alternate?.name].some((name) => normalize(name ?? '') === normalize(title)))
          return year;
        year = year || start;
        result.score = meta.imdbRating ?? alternate?.imdbRating;
        result.titlePreview = {
          id,
          title: (meta.name || title).slice(0, 200),
          year: year.slice(0, 4),
          description: (meta.description || '').trim().slice(0, 500),
          genres: (meta.genres || []).slice(0, 3).join(' · ').slice(0, 120),
          runtime: (meta.runtime || '').slice(0, 30),
        };
      }
    } catch {
      failed = true;
    }
    if (result.titlePreview) update?.({score: result.score, titlePreview: result.titlePreview});
    return year;
  }
  async function lookupFilmweb(imdbYear: Promise<string>) {
    try {
      result.filmweb = await filmweb(media, request, imdbYear);
      const id = result.filmweb?.split('-').at(-1);
      if (id) {
        const rating = z
          .object({id: z.number(), count: z.number(), rate: z.number().min(1).max(10).nullish()})
          .parse(await request('https://www.filmweb.pl/api/v1/film/' + id + '/rating'));
        if (String(rating.id) === id && rating.count > 0 && rating.rate != null) result.filmwebRating = rating.rate;
      }
    } catch {
      failed = true;
    }
    if (result.filmweb) update?.({filmweb: result.filmweb, filmwebRating: result.filmwebRating});
  }
  const imdb = lookupImdb();
  await Promise.all([imdb, lookupFilmweb(imdb)]);
  return {result, failed};
}
