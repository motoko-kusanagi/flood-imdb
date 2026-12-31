import {makeAutoObservable} from 'mobx';

import type {Feed, Rule, Item} from '@shared/types/Feed';

class FeedStore {
  feeds: Array<Feed> = [];
  rules: Array<Rule> = [];
  items: Array<Item> = [];

  activeID: string | null = null;
  search = '';

  get activeFeed() {
    return this.feeds.find((feed) => feed._id === this.activeID);
  }

  selectFeed(id: string | null) {
    this.activeID = id;
    this.search = '';
  }

  setSearch(value: string) {
    this.search = value;
  }

  constructor() {
    makeAutoObservable(this);
  }

  setFeeds(feeds: Array<Feed>): void {
    if (this.activeID && !feeds?.some((feed) => feed._id === this.activeID)) this.selectFeed(null);
    if (feeds == null) {
      this.feeds = [];
      return;
    }

    this.feeds = [...feeds].sort((a, b) => a.label.localeCompare(b.label));
  }

  setRules(rules: Array<Rule>): void {
    if (rules == null) {
      this.rules = [];
      return;
    }

    this.rules = [...rules].sort((a, b) => a.label.localeCompare(b.label));
  }

  handleFeedMonitorsFetchSuccess(feedMonitors: {feeds: Array<Feed>; rules: Array<Rule>}): void {
    this.setFeeds(feedMonitors.feeds);
    this.setRules(feedMonitors.rules);
  }

  handleItemsFetchSuccess(items: Array<Item>): void {
    this.items = items;
  }
}

export default new FeedStore();
