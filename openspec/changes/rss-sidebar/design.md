Reuse the monitor list, server feed cache and settings API. Keep the active source and search separate from torrent filters and modal results. Mount the reader in place of torrent actions and keyboard handlers. Refresh from the cache while open. Prefer explicit byte sizes over enclosure length, which can refer to the torrent file itself.

Use the feed publication timestamp for Added. Prefer structured swarm counts, then read labeled counts in description text. Treat zero as a valid count. Only expose HTTP(S) page links and render descriptions as plain text. No tracker page requests or torrent downloads are needed to browse items.

Display the publisher’s original size label and use Flood’s 1024-based convention for numeric sorting. In expanded view, pair short descriptions on tagged releases with the original filename. Use translucent blue interaction states over the current theme and a solid blue edge to mark selection.
