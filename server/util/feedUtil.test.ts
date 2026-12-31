import type {FeedItem} from 'feedsub';
import {describe, expect, it} from 'vitest';

import type {Rule} from '../../shared/types/Feed';
import {getFeedItemsMatchingRules, getTorrentUrlsFromFeedItem, toFeedItem} from './feedUtil';

const feedItem = (values: Record<string, unknown>): FeedItem => values as unknown as FeedItem;

const rule = (values: Partial<Rule>): Rule => ({
  type: 'rule',
  _id: 'rule-id',
  label: 'Rule',
  feedIDs: ['feed-id'],
  match: 'match',
  exclude: '',
  destination: '/downloads',
  tags: [],
  startOnLoad: true,
  ...values,
});

describe('getTorrentUrlsFromFeedItem', () => {
  it('Returns URLs from an array of enclosures', () => {
    const item = feedItem({
      enclosures: [{url: 'http://example.com/a.torrent'}, {}, {url: 'http://example.com/b.torrent'}],
    });

    expect(getTorrentUrlsFromFeedItem(item)).toEqual(['http://example.com/a.torrent', 'http://example.com/b.torrent']);
  });

  it('Returns a URL from a single enclosure', () => {
    const item = feedItem({enclosure: {url: 'http://example.com/a.torrent'}});

    expect(getTorrentUrlsFromFeedItem(item)).toEqual(['http://example.com/a.torrent']);
  });

  it('Returns a URL from the link tag', () => {
    const item = feedItem({link: 'http://example.com/a.torrent'});

    expect(getTorrentUrlsFromFeedItem(item)).toEqual(['http://example.com/a.torrent']);
  });

  it('Removes CDATA tags from the link', () => {
    const item = feedItem({link: '<![CDATA[http://example.com/a.torrent]]>'});

    expect(getTorrentUrlsFromFeedItem(item)).toEqual(['http://example.com/a.torrent']);
  });

  it('Returns an empty array when the item has no URL', () => {
    expect(getTorrentUrlsFromFeedItem(feedItem({}))).toEqual([]);
  });
});

describe('getFeedItemsMatchingRules', () => {
  it('Matches items by title', () => {
    const items = [feedItem({title: 'Ubuntu 24.04', enclosure: {url: 'http://example.com/ubuntu.torrent'}})];

    expect(getFeedItemsMatchingRules(items, [rule({match: 'ubuntu'})])).toEqual([
      {
        urls: ['http://example.com/ubuntu.torrent'],
        tags: [],
        matchTitle: 'Ubuntu 24.04',
        ruleID: 'rule-id',
        ruleLabel: 'Rule',
        destination: '/downloads',
        start: true,
      },
    ]);
  });

  it('Matches items by another field', () => {
    const items = [feedItem({title: 'Release', description: 'Ubuntu 24.04', link: 'http://example.com/a.torrent'})];

    const matched = getFeedItemsMatchingRules(items, [rule({field: 'description', match: 'ubuntu'})]);
    expect(matched).toHaveLength(1);
    expect(matched[0].urls).toEqual(['http://example.com/a.torrent']);
  });

  it('Excludes items matching the exclude pattern', () => {
    const items = [feedItem({title: 'Ubuntu beta', link: 'http://example.com/a.torrent'})];

    expect(getFeedItemsMatchingRules(items, [rule({match: 'ubuntu', exclude: 'beta'})])).toEqual([]);
  });

  it('Does not add the same URL twice', () => {
    const items = [
      feedItem({title: 'Ubuntu 24.04', link: 'http://example.com/a.torrent'}),
      feedItem({title: 'Ubuntu 25.04', link: 'http://example.com/a.torrent'}),
    ];

    expect(getFeedItemsMatchingRules(items, [rule({match: 'ubuntu'})])).toHaveLength(1);
  });

  it('Skips matched items without a URL', () => {
    expect(getFeedItemsMatchingRules([feedItem({title: 'Ubuntu'})], [rule({match: 'ubuntu'})])).toEqual([]);
  });
});

describe('toFeedItem', () => {
  it('keeps tracker size precision and parses language and tags', () => {
    const item = toFeedItem(feedItem({size: '13.35 GB', language: 'pl', tags: '1080p, H265,,Drama,1080p'}));
    expect(item).toMatchObject({
      size: Math.round(13.35 * 1024 ** 3),
      sizeLabel: '13.35 GB',
      language: 'pl',
      tags: ['1080p', 'H265', 'Drama'],
    });
    expect(toFeedItem(feedItem({size: '950 MB'})).size).toBe(950 * 1024 ** 2);
    expect(toFeedItem(feedItem({size: '1,5 GiB'})).size).toBe(1.5 * 1024 ** 3);
    expect(toFeedItem(feedItem({size: 'n/a', enclosure: {length: '2048'}})).size).toBe(2048);
  });

  it('extracts tracker statistics without mistaking counts for a file size', () => {
    const item = toFeedItem(
      feedItem({
        description: 'Category: Linux - Seeders: 12 - Leechers: 0',
        guid: 'https://example.org/torrent/1',
        comments: 'https://example.org/torrent/1#comments',
        link: 'https://example.org/download/1',
      }),
    );
    expect(item).toMatchObject({
      seeders: 12,
      leechers: 0,
      description: 'Category: Linux - Seeders: 12 - Leechers: 0',
      detailsUrl: 'https://example.org/torrent/1',
      commentsUrl: 'https://example.org/torrent/1#comments',
      urls: ['https://example.org/download/1'],
    });
    expect(item.size).toBeUndefined();
  });
  it('prefers explicit counts, keeps text and rejects unsafe or duplicate links', () => {
    const item = toFeedItem(
      feedItem({
        summary: '<b>Seeders: 9</b> &amp; more',
        'torznab:attr': [{name: 'seeders', value: '0'}],
        leechers: 'invalid',
        comments: 'javascript:alert(1)',
        guid: 'https://example.org/file',
        link: 'https://example.org/file',
      }),
    );
    expect(item.description).toBe('Seeders: 9 & more');
    expect(item.seeders).toBe(0);
    expect(item.leechers).toBeUndefined();
    expect(item.commentsUrl).toBeUndefined();
    expect(item.detailsUrl).toBeUndefined();
  });
  it('keeps links and reads RSS enclosure, repeated categories and date', () => {
    expect(
      toFeedItem(
        feedItem({
          title: 'Example',
          enclosure: {url: 'https://example.org/a', length: '1234'},
          category: ['Films', {text: 'HD'}],
          pubdate: '2026-01-01T00:00:00Z',
        }),
      ),
    ).toEqual({
      title: 'Example',
      urls: ['https://example.org/a'],
      size: 1234,
      category: 'Films, HD',
      published: Date.UTC(2026, 0, 1),
    });
  });
  it('prefers the torrent size over the enclosure length', () => {
    expect(
      toFeedItem(feedItem({'torznab:attr': [{name: 'size', value: '4294967296'}], enclosure: {length: '1234'}})).size,
    ).toBe(4294967296);
  });
  it('omits invalid metadata from the response', () => {
    expect(JSON.parse(JSON.stringify(toFeedItem(feedItem({size: '-1', pubdate: 'unknown', category: {}}))))).toEqual({
      title: 'Unknown',
      urls: [],
    });
  });
});
