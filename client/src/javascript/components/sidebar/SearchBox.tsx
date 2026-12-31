import classnames from 'classnames';
import {FC, useEffect, useRef} from 'react';
import {observer} from 'mobx-react-lite';
import {useLingui} from '@lingui/react';

import {Close, Search} from '@client/ui/icons';
import FeedStore from '@client/stores/FeedStore';
import TorrentFilterStore from '@client/stores/TorrentFilterStore';

const SearchBox: FC = observer(() => {
  const {i18n} = useLingui();
  const inputRef = useRef<HTMLInputElement>(null);

  const reading = !!FeedStore.activeFeed;
  const searchFilter = reading ? FeedStore.search : TorrentFilterStore.searchFilter;
  const setSearch = (value: string) =>
    reading ? FeedStore.setSearch(value) : TorrentFilterStore.setSearchFilter(value);

  useEffect(() => {
    if (inputRef.current != null) {
      if (searchFilter !== inputRef.current.value) {
        inputRef.current.value = searchFilter;
      }
    }
  }, [inputRef, searchFilter]);

  const isSearchActive = searchFilter !== '';

  return (
    <div
      className={classnames({
        sidebar__item: true,
        search: true,
        'is-in-use': isSearchActive,
      })}
    >
      {isSearchActive && (
        <button
          className="button search__reset-button"
          onClick={() => {
            setSearch('');
            if (inputRef.current != null) {
              inputRef.current.blur();
            }
          }}
          type="button"
        >
          <Close />
        </button>
      )}
      <Search />
      <input
        className="textbox"
        ref={inputRef}
        type="text"
        placeholder={i18n._(reading ? 'feeds.search' : 'sidebar.search.placeholder')}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
    </div>
  );
});

export default SearchBox;
