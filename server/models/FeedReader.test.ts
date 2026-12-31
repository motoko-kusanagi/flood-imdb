import {expect, it, vi} from 'vitest';

import FeedReader from './FeedReader';

it.each([100, 769])('keeps the newest entries across quiet and incremental polls for a %i-item snapshot', (length) => {
  const init = vi.spyOn(FeedReader.prototype, 'initReader').mockImplementation(() => undefined);
  const onNewItems = vi.fn();
  const reader = new FeedReader({
    feedID: 'demo',
    feedLabel: 'Demo',
    url: 'https://example.org/rss',
    interval: 5,
    maxHistory: 100,
    onNewItems,
  });
  init.mockRestore();

  const snapshot = Array.from({length}, (_, index) => ({title: String(index)}));
  reader.handleFeedItems(snapshot);
  reader.handleFeedItems([]);
  expect(reader.getItems()).toEqual(snapshot);
  const addition = [{title: 'Latest'}];
  reader.handleFeedItems(addition);
  expect(reader.getItems()).toEqual([...snapshot.slice(1), ...addition]);
  expect(onNewItems).toHaveBeenLastCalledWith(reader.getOptions(), addition);
});
