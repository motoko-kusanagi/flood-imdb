# Flood with IMDb, Filmweb and sidebar RSS

This fork of [Flood](https://github.com/jesec/flood) adds movie and series ratings to the torrent list and lets you browse saved RSS feeds in the same window. The [original Flood README](README.upstream.md) covers installation and the features shared with upstream.

## Browse RSS feeds from the sidebar

Open **Torrent Feeds → Feeds** and check **Show RSS feeds in sidebar**. Your saved sources appear between **Filter by Location** and **Disk Usage**. The setting is off by default. It uses your existing subscriptions and leaves download rules unchanged.

![Flood in dark mode with PTE selected in the sidebar, one release expanded to show tags and another checked for download](screenshots/rss.png)

- **Find a release.** Search by title, category, description, language or tag. Click a column heading to sort. **Added** shows when the feed published the release.
- **Inspect a release.** Expand the arrow beside a title to see the full filename, description, tags and any tracker or comments links. In expanded view, tagged releases can show a short title above the original filename.
- **Queue downloads.** Check one or more releases and click **Download** to review them in Flood’s **Add Torrents** dialog.
- **Return to torrents.** Click **Back to torrents** or a torrent filter. Your torrent search stays separate from the feed search.

The reader hides columns when the entire feed omits a field. Here’s how the two feeds we tested differed.

| Feed         | What the reader showed                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------- |
| PTE          | File size, category, date, language and tags such as resolution, codec, genre and audio format |
| TorrentLeech | Category, date, seeder and leecher counts, plus links to the release and its comments          |

Sizes such as `950 MB` and `5.24 GB` sort numerically. A refresh with no new releases keeps the existing list intact.

## Compare IMDb and Filmweb ratings

Choose **IMDb** and **Filmweb** under **Settings → User Interface → Torrent Detail Columns**. Click either column heading to sort by score, or click a linked score to open the corresponding movie or series in a new tab.

![Flood’s compact torrent list with separate sortable IMDb and Filmweb rating columns beside each title](screenshots/ratings.png)

Hover over a matched title or click the clapperboard to preview the poster, synopsis, year, runtime, genres and ratings when available. Episodes link to the series. IMDb and Filmweb matches load independently, so a missing result on one site does not hide the other.

**Privacy.** Automatic matching is optional. When enabled, Flood sends titles parsed from torrent names, including private torrents, to Cinemeta and Filmweb. It caches matches on the server. A local ratings index is also supported. See [ratings and preview settings](IMDb-Setup.md) for details.

_Both screenshots show the fork’s interface with fictional releases and sample scores._
