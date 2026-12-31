import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, userEvent, within} from 'storybook/test';
import {observer} from 'mobx-react-lite';

import MockStateStore from '@client/storybook-mocks/MockStateStore';
import FeedStore from '@client/stores/FeedStore';
import SettingStore from '@client/stores/SettingStore';
import UIStore from '@client/stores/UIStore';

import FeedReader from './FeedReader';
import FeedsTab from './modals/feeds-modal/FeedsTab';
import SearchBox from './sidebar/SearchBox';
import SidebarFeeds from './sidebar/SidebarFeeds';
import SidebarFilter from './sidebar/SidebarFilter';

const Reader = observer(() => (
  <>
    <FeedsTab />
    <SearchBox />
    <ul>
      <SidebarFilter name="All torrents" slug="" count={1} isActive handleClick={() => undefined} />
    </ul>
    <SidebarFeeds />
    {FeedStore.activeFeed && <FeedReader feed={FeedStore.activeFeed} />}
  </>
));

const meta: Meta<typeof Reader> = {
  title: 'Components/FeedReader',
  component: Reader,
  beforeEach: () => {
    MockStateStore.reset();
    MockStateStore.setState({
      feedItems: [
        {title: 'Desktop', size: 1024, category: 'Linux', urls: ['https://example.org/a']},
        {title: 'Server', size: 2048, urls: ['https://example.org/b']},
      ],
    });
    SettingStore.saveFloodSettings({UISidebarFeeds: false});
    return () => {
      UIStore.setActiveModal(null);
      SettingStore.saveFloodSettings({UISidebarFeeds: false});
    };
  },
};
export default meta;
export const Browse: StoryObj<typeof meta> = {
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);
    expect(canvas.queryByLabelText('RSS')).toBeNull();
    await userEvent.click(canvas.getByText('Show RSS feeds in sidebar'));
    await userEvent.click(await within(await canvas.findByLabelText('RSS')).findByText('Ubuntu Releases'));
    const table = within(await canvas.findByRole('table'));
    await userEvent.click(table.getByText('Size'));
    expect(table.getAllByRole('row')[1]).toHaveTextContent('Server');
    await userEvent.type(canvas.getByPlaceholderText('Search term'), 'linux');
    expect(table.queryByText('Server')).toBeNull();
    await userEvent.click(table.getByText('Desktop'));
    await userEvent.click(canvas.getByText(/Download \(1\)/));
    expect(UIStore.activeModal).toMatchObject({id: 'add-torrents', urls: [{id: 0, value: 'https://example.org/a'}]});
    await userEvent.click(canvas.getByText('All torrents'));
    expect(canvas.queryByRole('table')).toBeNull();
    await userEvent.click(within(canvas.getByLabelText('RSS')).getByText('Fedora Torrents'));
    await canvas.findByRole('table');
    await userEvent.click(canvas.getByText('Show RSS feeds in sidebar'));
    expect(canvas.queryByRole('table')).toBeNull();
    expect(canvas.queryByLabelText('RSS')).toBeNull();
  },
};
