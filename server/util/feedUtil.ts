import type {FeedItem} from 'feedsub';

import type {AddTorrentByURLOptions} from '../../shared/schema/api/torrents';
import type {Item, Rule} from '../../shared/types/Feed';
import {cdata as matchCDATA} from '../../shared/util/regEx';

interface PendingDownloadItems extends Required<
  Pick<AddTorrentByURLOptions, 'urls' | 'destination' | 'tags' | 'start'>
> {
  matchTitle: string;
  ruleID: string;
  ruleLabel: string;
}

interface RSSEnclosure {
  url?: string;
  length?: number;
  type?: string;
}

// TODO: Allow users to specify which key contains the URLs.
export const getTorrentUrlsFromFeedItem = (feedItem: FeedItem): Array<string> => {
  // If we've got an Array of enclosures, we'll iterate over the values and
  // look for the url key.
  const RSSEnclosures = feedItem.enclosures as unknown as Array<RSSEnclosure> | undefined;
  if (RSSEnclosures && Array.isArray(RSSEnclosures)) {
    return RSSEnclosures.reduce((urls: Array<string>, enclosure) => {
      if (typeof enclosure.url === 'string') {
        urls.push(enclosure.url);
      }

      return urls;
    }, []);
  }

  // If we've got a Object of enclosures, use url key
  const RSSEnclosure = feedItem.enclosure as RSSEnclosure | undefined;
  if (typeof RSSEnclosure?.url === 'string') {
    return [RSSEnclosure.url];
  }

  // If there are no enclosures, then use the link tag instead
  if (feedItem.link) {
    // remove CDATA tags around links
    const cdata = matchCDATA.exec(feedItem.link as string);

    if (cdata && cdata[1]) {
      return [cdata[1]];
    }

    return [feedItem.link as string];
  }

  return [];
};

export const getFeedItemsMatchingRules = (
  feedItems: Array<FeedItem>,
  rules: Array<Rule>,
): Array<PendingDownloadItems> => {
  return feedItems.reduce((matchedItems: Array<PendingDownloadItems>, feedItem) => {
    rules.forEach((rule) => {
      const matchField = rule.field ? (feedItem[rule.field] as string) : (feedItem.title as string);
      const isMatched = new RegExp(rule.match, 'gi').test(matchField);
      const isExcluded = rule.exclude !== '' && new RegExp(rule.exclude, 'gi').test(matchField);

      if (isMatched && !isExcluded) {
        const torrentUrls = getTorrentUrlsFromFeedItem(feedItem);
        const isAlreadyDownloaded = matchedItems.some((matchedItem) =>
          torrentUrls.every((url) => matchedItem.urls.includes(url)),
        );

        if (!isAlreadyDownloaded && torrentUrls[0] != null) {
          matchedItems.push({
            urls: torrentUrls,
            tags: rule.tags,
            matchTitle: feedItem.title as string,
            ruleID: rule._id,
            ruleLabel: rule.label,
            destination: rule.destination,
            start: rule.startOnLoad,
          });
        }
      }
    });

    return matchedItems;
  }, []);
};

// Feed text and links come from external publishers. Never treat descriptions as HTML.
const feedText = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  return (
    value
      .slice(0, 16384)
      .replace(/<[^<>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/\s+/g, ' ')
      .trim() || undefined
  );
};

const webLink = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return undefined;
  return url.href;
};

// Preserve the publisher's precision. Use Flood's 1024-based units for sorting.
const parseFeedSize = (input: unknown) => {
  if (typeof input !== 'string' && typeof input !== 'number') return undefined;
  const label = String(input).trim();
  const match = /^(\d+(?:[.,]\d+)?)\s*([KMGT]i?B|B)?$/i.exec(label);
  if (!match) return undefined;
  const unit = match[2]?.toUpperCase();
  const power = unit ? 'BKMGT'.indexOf(unit[0]) : 0;
  const size = Math.round(Number(match[1].replace(',', '.')) * 1024 ** power);
  return Number.isSafeInteger(size) && size > 0 ? {size, sizeLabel: unit ? label : undefined} : undefined;
};

export const toFeedItem = (item: FeedItem): Item => {
  const attributes = [item['torznab:attr'], item['newznab:attr']].flat();
  const attribute = (name: string) =>
    attributes.filter((attr) => typeof attr === 'object').find((attr) => attr?.name === name)?.value;
  const description = feedText(item.description) ?? feedText(item.summary) ?? feedText(item['content:encoded']);
  const count = (name: 'seeders' | 'leechers', pattern: RegExp) => {
    const raw = item[name] ?? attribute(name) ?? description?.match(pattern)?.[1];
    if (typeof raw !== 'string' && typeof raw !== 'number') return undefined;
    if (!/^\d+$/.test(String(raw).trim())) return undefined;
    const value = Number(raw);
    return Number.isSafeInteger(value) ? value : undefined;
  };
  const urls = getTorrentUrlsFromFeedItem(item);
  const details = webLink(item.guid);
  const commentsUrl = webLink(item.comments);
  const enclosure = [item.enclosure, item.enclosures].flat().find((entry) => typeof entry === 'object');
  const parsedSize = parseFeedSize(item.size) ?? parseFeedSize(attribute('size')) ?? parseFeedSize(enclosure?.length);
  const tags = [
    ...new Set(
      [item.tags]
        .flat()
        .flatMap((value) => feedText(value)?.split(',') ?? [])
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ].slice(0, 64);
  const category = [item.category]
    .flat()
    .map((entry) => (typeof entry === 'string' ? entry : (entry?.term ?? entry?.text)))
    .filter((entry) => typeof entry === 'string' && entry.trim())
    .join(', ');
  const date = item.pubdate ?? item.published ?? item.updated;
  const published = typeof date === 'string' ? Date.parse(date) : NaN;

  return {
    title: typeof item.title === 'string' ? item.title : 'Unknown',
    urls,
    description,
    seeders: count('seeders', /\bseeders\s*:\s*(\d+)\b/i),
    leechers: count('leechers', /\bleechers\s*:\s*(\d+)\b/i),
    detailsUrl: details && !urls.includes(details) && details !== commentsUrl ? details : undefined,
    commentsUrl,
    ...parsedSize,
    language: feedText(item.language),
    tags: tags.length ? tags : undefined,
    category: category || undefined,
    published: Number.isFinite(published) ? published : undefined,
  };
};
