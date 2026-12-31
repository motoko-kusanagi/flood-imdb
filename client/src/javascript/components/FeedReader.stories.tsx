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

export const TrackerMetadata: StoryObj<typeof meta> = {
  play: async ({canvasElement}) => {
    MockStateStore.setState({
      feedItems: [
        {
          title: 'Desktop',
          category: 'Linux',
          description: 'New image - Seeders: 10 - Leechers: 0',
          seeders: 10,
          leechers: 0,
          published: 1700000000000,
          detailsUrl: 'https://example.org/details',
          commentsUrl: 'https://example.org/details#comments',
          urls: ['https://example.org/a'],
        },
        {title: 'Server', seeders: 2, leechers: 4, published: 1710000000000, urls: ['https://example.org/b']},
      ],
    });
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText('Show RSS feeds in sidebar'));
    await userEvent.click(await within(await canvas.findByLabelText('RSS')).findByText('Ubuntu Releases'));
    const table = within(await canvas.findByRole('table'));
    expect(table.queryByText('Size')).toBeNull();
    expect(table.getByRole('columnheader', {name: /Added/})).toBeInTheDocument();
    expect(table.getByText('0')).toBeInTheDocument();
    expect(table.getAllByRole('row')[1]).toHaveTextContent('Server');
    await userEvent.click(table.getByText('Seeders'));
    expect(table.getAllByRole('row')[1]).toHaveTextContent('Desktop');
    await userEvent.type(canvas.getByPlaceholderText('Search term'), 'new image');
    expect(table.queryByText('Server')).toBeNull();
    await userEvent.click(table.getByRole('button', {name: 'Details for Desktop'}));
    expect(table.getByText('New image - Seeders: 10 - Leechers: 0')).toBeInTheDocument();
    expect(table.getByText('Comments')).toHaveAttribute('href', 'https://example.org/details#comments');
    expect(table.getByText('View on tracker')).toHaveAttribute('href', 'https://example.org/details');
    expect(table.getByRole('checkbox')).not.toBeChecked();
  },
};

export const TaggedReleases: StoryObj<typeof meta> = {
  globals: {theme: 'dark'},
  play: async ({canvasElement}) => {
    SettingStore.saveFloodSettings({torrentListViewSize: 'expanded'});
    MockStateStore.setState({
      feedItems: [
        {
          title: 'Northern.Lights.2026.MULTi.2160p.WEB.H265',
          description: 'Northern Lights',
          tags: ['2160p', 'H265', 'Documentary'],
          language: 'pl',
          category: 'movies UHD',
          size: 5630000000,
          sizeLabel: '5.24 GB',
          published: 1700000000000,
          urls: ['https://example.org/a'],
        },
        {
          title: 'Wild.Coast.S01E05.1080p',
          description: 'Wild Coast',
          tags: ['1080p', 'Nature'],
          language: 'en',
          category: 'TV HD',
          size: 700000000,
          sizeLabel: '667 MB',
          published: 1690000000000,
          urls: ['https://example.org/b'],
        },
      ],
    });
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText('Show RSS feeds in sidebar'));
    await userEvent.click(await within(await canvas.findByLabelText('RSS')).findByText('Ubuntu Releases'));
    const table = within(await canvas.findByRole('table'));
    const name = table.getByText('Northern Lights');
    const row = name.closest('tr')!;
    expect(row).toHaveTextContent('5.24 GB');
    expect(row).toHaveTextContent('2160p');
    expect(row).toHaveTextContent('pl');
    await userEvent.click(name);
    expect(row).toHaveAttribute('data-selected', 'true');
    await userEvent.click(within(row).getByRole('button'));
    expect(table.getByText('Documentary')).toBeInTheDocument();
    await userEvent.type(canvas.getByPlaceholderText('Search term'), 'documentary');
    expect(table.queryByText('Wild Coast')).toBeNull();
  },
};
