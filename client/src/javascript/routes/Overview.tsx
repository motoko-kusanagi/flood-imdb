import {FC, lazy, useEffect} from 'react';

import {observer} from 'mobx-react-lite';
import FeedStore from '@client/stores/FeedStore';
import FeedReader from '@client/components/FeedReader';
import ActionBar from '@client/components/torrent-list/ActionBar';
import ApplicationContent from '@client/components/layout/ApplicationContent';
import ApplicationPanel from '@client/components/layout/ApplicationPanel';
import ApplicationView from '@client/components/layout/ApplicationView';
import FloodActions from '@client/actions/FloodActions';
import Sidebar from '@client/components/sidebar/Sidebar';
import TorrentList from '@client/components/torrent-list/TorrentList';

// Load OverlayScrollbars CSS into the third-party layer
import '@client/util/loadOverlayScrollbars';

const Alerts = lazy(() => import('@client/components/alerts/Alerts'));
const Modals = lazy(() => import('@client/components/modals/Modals'));

const Overview: FC = () => {
  useEffect(() => {
    FloodActions.startActivityStream();
  }, []);

  const feed = FeedStore.activeFeed;
  return (
    <ApplicationView>
      <Sidebar />
      <ApplicationContent>
        <ApplicationPanel modifier="torrent-list" className="view--torrent-list">
          {feed ? (
            <FeedReader key={feed._id} feed={feed} />
          ) : (
            <>
              <ActionBar />
              <TorrentList />
            </>
          )}
        </ApplicationPanel>
        <Modals />
        <Alerts />
      </ApplicationContent>
    </ApplicationView>
  );
};

export default observer(Overview);
