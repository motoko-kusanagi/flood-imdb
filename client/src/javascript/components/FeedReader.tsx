import {FC, useEffect, useState} from 'react';
import {observer} from 'mobx-react-lite';
import {Trans, useLingui} from '@lingui/react';

import type {Feed, Item} from '@shared/types/Feed';
import FeedActions from '@client/actions/FeedActions';
import FeedStore from '@client/stores/FeedStore';
import SettingStore from '@client/stores/SettingStore';
import UIStore from '@client/stores/UIStore';
import {Button} from '@client/ui';
import Size from './general/Size';

const columns = {
  title: 'torrents.properties.name',
  size: 'torrents.details.general.size',
  category: 'torrents.properties.category',
  published: 'feeds.published',
} as const;
type Column = keyof typeof columns;

const FeedReader: FC<{feed: Feed}> = observer(({feed}) => {
  const {i18n} = useLingui();
  const [items, setItems] = useState<Item[]>();
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [sort, setSort] = useState<{key: Column; ascending: boolean}>({key: 'published', ascending: false});

  useEffect(() => {
    let active = true;
    let timer: number;
    const load = async () => {
      try {
        const data = await FeedActions.getItems(feed._id, '');
        if (!active) return;
        setItems(data);
        setFailed(false);
        const available = new Set(data.map((item) => item.urls[0]));
        setSelected((previous) => previous.filter((url) => available.has(url)));
      } catch {
        if (active) setFailed(true);
      }
      if (active) timer = window.setTimeout(load, 60000);
    };
    load();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [feed._id, feed.url, refresh]);

  const query = FeedStore.search.trim().toLowerCase();
  const rows =
    items?.filter((item) => item.title.toLowerCase().includes(query) || item.category?.toLowerCase().includes(query)) ??
    [];
  rows.sort((a, b) => {
    const x = a[sort.key],
      y = b[sort.key];
    if (x == null || y == null) return Number(x == null) - Number(y == null);
    const order =
      typeof x === 'number' && typeof y === 'number'
        ? x - y
        : String(x).localeCompare(String(y), i18n.locale, {numeric: true});
    return sort.ascending ? order : -order;
  });
  const download = (urls: string[]) =>
    UIStore.setActiveModal({id: 'add-torrents', tab: 'by-url', urls: urls.map((value, id) => ({id, value}))});
  const dates = new Intl.DateTimeFormat(i18n.locale, {dateStyle: 'medium', timeStyle: 'short'});
  return (
    <>
      <div className="action-bar rss-toolbar">
        <button type="button" onClick={() => FeedStore.selectFeed(null)}>
          ← <Trans id="feeds.back" />
        </button>
        <strong title={feed.label}>{feed.label}</strong>
        <button type="button" onClick={() => setRefresh(refresh + 1)}>
          <Trans id="feeds.refresh" />
        </button>
        <Button disabled={!selected.length} onClick={() => download(selected)}>
          <Trans id="button.download" />
          {selected.length > 0 && ` (${selected.length})`}
        </Button>
      </div>
      <div className="torrents rss-reader">
        {failed && (
          <div role="alert">
            <Trans id="feeds.failed" />
          </div>
        )}
        {!failed && !rows.length && (
          <div role="status">
            <Trans id={!items ? 'feeds.loading' : query ? 'feeds.no.items.matching' : 'feeds.empty'} />
          </div>
        )}
        {!!rows.length && (
          <div className="rss-scroll">
            <table aria-label={feed.label} className={SettingStore.floodSettings.torrentListViewSize}>
              <thead>
                <tr>
                  {(Object.keys(columns) as Column[]).map((key) => (
                    <th key={key} aria-sort={sort.key === key ? (sort.ascending ? 'ascending' : 'descending') : 'none'}>
                      <button
                        type="button"
                        onClick={() =>
                          setSort({
                            key,
                            ascending: sort.key === key ? !sort.ascending : key !== 'size' && key !== 'published',
                          })
                        }
                      >
                        {i18n._(columns[key])}
                        {sort.key === key && (sort.ascending ? ' ↑' : ' ↓')}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({title, urls, size, category, published}, index) => {
                  const url = urls[0];
                  const checked = selected.includes(url);
                  return (
                    <tr key={`${title}-${index}`} className={checked ? 'is-selected' : ''}>
                      <td>
                        <label title={title}>
                          <input
                            type="checkbox"
                            disabled={!url}
                            checked={checked}
                            onChange={() =>
                              setSelected(checked ? selected.filter((value) => value !== url) : [...selected, url])
                            }
                          />
                          <span>{title}</span>
                        </label>
                      </td>
                      <td>{size == null ? '—' : <Size value={size} />}</td>
                      <td title={category}>{category ?? '—'}</td>
                      <td>{published == null ? '—' : dates.format(published)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
});
export default FeedReader;
