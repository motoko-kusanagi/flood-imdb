import {FC, useEffect, useState} from 'react';
import {observer} from 'mobx-react-lite';
import {Trans} from '@lingui/react';
import FeedActions from '@client/actions/FeedActions';
import FeedStore from '@client/stores/FeedStore';
import SettingStore from '@client/stores/SettingStore';
import UIStore from '@client/stores/UIStore';
import {Feed} from '@client/ui/icons';

import Expando from './Expando';

const SidebarFeeds: FC = observer(() => {
  const [expanded, setExpanded] = useState(true);
  const enabled = SettingStore.floodSettings.UISidebarFeeds;
  useEffect(() => {
    if (enabled) FeedActions.fetchFeedMonitors();
    return () => FeedStore.selectFeed(null);
  }, [enabled]);

  if (!enabled) return null;
  return (
    <ul className="sidebar-filter sidebar__item" aria-label="RSS">
      <li className="sidebar-filter__item">
        <Expando
          className="sidebar-filter__item--heading"
          expanded={expanded}
          handleClick={() => setExpanded(!expanded)}
        >
          RSS
        </Expando>
      </li>
      {expanded && !FeedStore.feeds.length && (
        <li>
          <button type="button" className="sidebar-filter__item" onClick={() => UIStore.setActiveModal({id: 'feeds'})}>
            + <Trans id="feeds.tabs.heading" />
          </button>
        </li>
      )}
      {expanded &&
        FeedStore.feeds.map(({_id, label}) => (
          <li key={_id}>
            <button
              type="button"
              aria-pressed={FeedStore.activeID === _id}
              className={FeedStore.activeID === _id ? 'sidebar-filter__item is-active' : 'sidebar-filter__item'}
              onClick={() => FeedStore.selectFeed(_id)}
            >
              <Feed />
              <span className="name" style={{maxWidth: '100%'}} title={label}>
                {label}
              </span>
            </button>
          </li>
        ))}
    </ul>
  );
});
export default SidebarFeeds;
