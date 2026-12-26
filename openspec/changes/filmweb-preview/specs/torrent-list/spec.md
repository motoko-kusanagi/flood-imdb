## ADDED Requirements

### Requirement: Filmweb scores and previews

Flood SHALL preserve title links and show available community ratings.

#### Scenario: Rating unavailable

- **WHEN** the rating request fails
- **THEN** the matched link remains usable

#### Scenario: Preview available

- **WHEN** the user hovers a title or taps its information control
- **THEN** a dismissible preview shows available metadata and loads the poster on demand
