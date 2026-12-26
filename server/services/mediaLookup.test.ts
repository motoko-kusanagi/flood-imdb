import {mkdtemp, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

import type {TorrentList} from '@shared/types/Torrent';
import {expect, it, vi} from 'vitest';

import {AutomaticRatings} from './imdbRatings';
import {type Media, parseMedia, resolveMedia} from './mediaLookup';

it('waits for magnet metadata, skips non-video files and preserves numeric titles', () => {
  expect(parseMedia('a'.repeat(40))).toBeUndefined();
  expect(parseMedia('Ubuntu.2025.iso')).toBeUndefined();
  expect(parseMedia('1917.2019.1080p.mkv')).toEqual({title: '1917', kind: 'movie', year: '2019'});
  expect(parseMedia('Example.S02E04.720p')).toEqual({title: 'Example', kind: 'series', year: ''});
});

it('uses the series premiere year to find the Polish page and ignores ambiguous results', async () => {
  const media = parseMedia('Example.S01E02.mkv')!;
  const responses = [
    {metas: [{name: 'Example', id: 'tt1234567', releaseInfo: '2017–2021'}]},
    {searchHits: [{id: 1, type: 'serial', matchedTitle: 'Example'}]},
    {meta: {imdbRating: '8.2'}},
    {entityName: 'serial', year: 2017, title: {title: 'Mój serial'}},
    {id: 1, count: 123, rate: 8.785},
  ];
  const request = vi.fn(async () => responses.shift());
  expect(await resolveMedia(media, request)).toEqual({
    result: {
      score: 8.2,
      filmwebRating: 8.785,
      titlePreview: {id: 'tt1234567', title: 'Example', year: '2017', genres: '', runtime: '', description: ''},
      filmweb: '/serial/M%C3%B3j+serial-2017-1',
    },
    failed: false,
  });
  const ambiguous = async () => ({
    metas: [
      {name: 'Example', id: 'tt1'},
      {name: 'Example', id: 'tt2'},
    ],
  });
  expect((await resolveMedia(media, ambiguous)).result.score).toBeUndefined();
});

it('can resolve a movie link during a Cinemeta outage', async () => {
  const response = await resolveMedia(parseMedia('Demo.2023.mkv')!, async (url) => {
    if (url.includes('cinemeta')) throw new Error();
    return url.includes('/live/')
      ? {searchHits: [{type: 'film', id: 1, matchedTitle: 'Demo'}]}
      : {entityName: 'film', year: 2023};
  });
  expect(response).toMatchObject({result: {filmweb: '/film/Demo-2023-1'}, failed: true});
});

const list = (...names: string[]) =>
  Object.fromEntries(names.map((name, i) => [String(i), {name, hash: String(i)}])) as TorrentList;

it('prioritizes new arrivals, shares pending requests across episodes and reloads disk cache', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ratings-'));
  try {
    const order: string[] = [];
    let release!: () => void;
    const wait = new Promise<void>((resolve) => {
      release = resolve;
    });
    const lookup = vi.fn(async (media: Media) => {
      order.push(media.title);
      await wait;
      return {result: {score: 8}, failed: false};
    });
    const engine = new AutomaticRatings(dir, lookup, 1);
    const first = list('Series.S01E01', 'Old.2020.mkv');
    const next = list('Series.S01E01', 'Old.2020.mkv', 'New.2024.mkv', 'Series.S02E01');
    expect(engine.collect(first, {}, new Map()).size).toBe(0);
    await vi.waitFor(() => expect(order).toEqual(['Series']));
    engine.collect(next, first, new Map());
    engine.collect(next, next, new Map());
    release();
    await vi.waitFor(async () => expect((await readdir(dir)).filter((n) => n.endsWith('.json'))).toHaveLength(3));
    expect(order).toEqual(['Series', 'New', 'Old']);
    expect(engine.collect(next, next, new Map()).size).toBe(4);
    const restarted = new AutomaticRatings(dir, lookup, 1);
    restarted.collect(next, {}, new Map());
    await vi.waitFor(() => expect(restarted.collect(next, next, new Map()).size).toBe(4));
    expect(lookup).toHaveBeenCalledTimes(3);
  } finally {
    await rm(dir, {recursive: true});
  }
});

it('retains the Filmweb link and IMDb preview if the rating endpoint is unavailable', async () => {
  const responses = [
    {metas: [{name: 'Example', id: 'tt1234567', year: 2010}]},
    {searchHits: [{id: 3, type: 'film', matchedTitle: 'Example'}]},
    {meta: {name: 'Example', description: 'Short summary', runtime: '100 min', genres: ['Drama'], imdbRating: '7.4'}},
    {entityName: 'film', year: 2010},
  ];
  const {result, failed} = await resolveMedia(parseMedia('Example.2010.mkv')!, async () => responses.shift());
  expect(failed).toBe(true);
  expect(result.filmwebRating).toBeUndefined();
  expect(result).toMatchObject({
    score: 7.4,
    filmweb: '/film/Example-2010-3',
    titlePreview: {id: 'tt1234567', description: 'Short summary', runtime: '100 min', genres: 'Drama'},
  });
});

it('publishes the 2026 Lalka Filmweb rating while Cinemeta is pending, even with eight candidates', async () => {
  const media = parseMedia('Lalka.2026.PL.1080p.WEB-DL.H264-inTGrity')!;
  expect(media).toEqual({title: 'Lalka', year: '2026', kind: 'movie'});
  let finish!: (response: unknown) => void;
  const wait = new Promise((resolve) => {
    finish = resolve;
  });
  const update = vi.fn();
  const result = resolveMedia(
    media,
    async (url) => {
      if (url.includes('cinemeta')) return wait;
      if (url.includes('/live/'))
        return {searchHits: Array.from({length: 8}, (_, id) => ({id: id + 1, type: 'film', matchedTitle: 'Lalka'}))};
      if (url.endsWith('/rating')) return {id: 7, count: 120, rate: 7.64};
      return {year: url.endsWith('/7/preview') ? 2026 : 1968, entityName: 'film'};
    },
    update,
  );
  await vi.waitFor(() => expect(update).toHaveBeenCalledWith({filmweb: '/film/Lalka-2026-7', filmwebRating: 7.64}));
  finish({metas: []});
  expect(await result).toEqual({failed: false, result: {filmweb: '/film/Lalka-2026-7', filmwebRating: 7.64}});
});

it('can resolve a unique yearless series without IMDb', async () => {
  const result = await resolveMedia(parseMedia('Example.S02E01.mkv')!, async (url) => {
    if (url.includes('cinemeta')) throw new Error();
    if (url.includes('/live/')) return {searchHits: [{id: 2, type: 'serial', matchedTitle: 'Example'}]};
    if (url.endsWith('/rating')) return {id: 2, count: 10, rate: 8};
    return {year: 2021, entityName: 'serial'};
  });
  expect(result.result).toMatchObject({filmweb: '/serial/Example-2021-2', filmwebRating: 8});
});

it('verifies a translated series through its detail title and fills the missing score from the same live ID', async () => {
  const media = parseMedia('Wsrod.Nocnej.Ciszy.S01.PL.1080p.AMZN.WEB-DL.DDP5.1.HEVC-TV4TG')!;
  expect(media).toEqual({kind: 'series', year: '', title: 'Wsrod Nocnej Ciszy'});
  const {result} = await resolveMedia(media, async (url) => {
    if (url.includes('/catalog/')) return {metas: [{name: 'Silent Night', id: 'tt38961437', releaseInfo: '2026'}]};
    if (url.includes('/meta/series/tt38961437.json'))
      return {
        meta: url.includes('cinemeta-live')
          ? {name: 'Silent Night', imdbRating: '7.6'}
          : {name: 'Wśród nocnej ciszy', imdbRating: ''},
      };
    if (url.includes('/live/'))
      return {
        searchHits: [
          {id: 10098719, type: 'serial', matchedTitle: 'Wśród nocnej ciszy'},
          {id: 11845, type: 'film', matchedTitle: 'Wśród nocnej ciszy'},
        ],
      };
    if (url.endsWith('/rating')) return {id: 10098719, rate: 8.77691, count: 123};
    return {year: 2026, entityName: 'serial', originalTitle: {title: 'Wśród nocnej ciszy'}};
  });
  expect(result).toMatchObject({
    score: 7.6,
    titlePreview: {id: 'tt38961437'},
    filmwebRating: 8.77691,
    filmweb: '/serial/W%C5%9Br%C3%B3d+nocnej+ciszy-2026-10098719',
  });
});

it('does not trust an unrelated single translated result', async () => {
  const {result} = await resolveMedia(parseMedia('Unrelated.2026.mkv')!, async (url) => {
    if (url.includes('/catalog/')) return {metas: [{id: 'tt123', name: 'Other', year: 2026}]};
    if (url.includes('/meta/')) return {meta: {name: 'Other', imdbRating: 9}};
    return {searchHits: []};
  });
  expect(result.titlePreview).toBeUndefined();
  expect(result.score).toBeUndefined();
});

it('follows only a matching Cinemeta live redirect', async () => {
  const url = 'https://cinemeta-live.strem.io/meta/movie/tt37082105.json';
  const mock = vi.fn(async (input: string) => {
    if (input.includes('filmweb')) return Response.json({searchHits: []});
    if (input.includes('/catalog/')) return Response.json({metas: [{name: 'Lalka', id: 'tt37082105', year: 2026}]});
    if (input === url) return Response.json({meta: {name: 'The Doll', imdbRating: 7.7}});
    return Response.redirect(url, 307);
  });
  vi.stubGlobal('fetch', mock);
  try {
    const {result} = await resolveMedia(parseMedia('Lalka.2026.PL.mkv')!);
    expect(result.score).toBe(7.7);
    expect(mock).toHaveBeenCalledWith(url, expect.objectContaining({redirect: 'manual'}));
  } finally {
    vi.unstubAllGlobals();
  }
});
