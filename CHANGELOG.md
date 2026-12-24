# Changelog

## [1.3.0] - 2026-12-23

### Added

- Added `slice_inspect_runtime` tool to inspect a live local `slice dev` app via its localhost-only
  `/@slice-inspect` SSE bridge and return an automatically redacted `slice.inspect()` snapshot
  (active route, theme, locale, component counts, memory-leak orphans, redacted contexts, recent
  errors, and optional component tree, logs, and recorded events).
- Added unit tests (`tests/inspect-runtime.test.mjs`) verifying loopback host/port validation and
  `200`/`503`/`404` bridge handling.

## [1.2.1] - 2026-10-26

### Fixed

- Pointed the default Components catalog manifest and raw URLs at the renamed
  `slicejs-components` repository. The old `slice.js_visual_library` URLs relied on GitHub redirects.
- Environment overrides (`SLICE_COMPONENTS_MANIFEST_URL`, `SLICE_COMPONENTS_RAW_BASE_URL`) still
  take precedence.

## [1.2.0] - 2026-10-23

### Added

- Added separate framework and Slice.js Components documentation catalogs.
- Added namespace-aware list, search, and Markdown retrieval tools for both catalogs.
- Added catalog revision, version, source path, and raw URL metadata.
- Added environment overrides for framework and Components documentation mirrors.

### Changed

- Clarified that the original unnamespaced tools target the framework documentation catalog.
