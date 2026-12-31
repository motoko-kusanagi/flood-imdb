## ADDED Requirements

### Requirement: Optional RSS navigation

Flood SHALL show saved subscriptions between locations and disk usage when enabled.

#### Scenario: Enable and return

- **WHEN** a user enables the preference and selects a source
- **THEN** the main panel shows its items and selecting a torrent filter restores the torrent view

#### Scenario: Hide feeds

- **WHEN** the preference is disabled
- **THEN** subscriptions and rules remain available in Torrent Feeds

### Requirement: Browse cached items

Flood SHALL allow searching and sorting entries and opening downloadable links in Add Torrents.

#### Scenario: Sparse entry

- **WHEN** a source omits size, category or date
- **THEN** the title remains visible and missing fields are marked with a dash

#### Scenario: Tracker metadata

- **WHEN** tracker entries include seeder and leecher counts, publication times, descriptions or tracker page links
- **THEN** the reader shows sortable counts and dates, searches descriptions and expands individual entries to show text and web links
- **AND** columns absent from the entire source are hidden
