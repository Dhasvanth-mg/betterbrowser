# Architecture

Electron hosts the local HTML shell. Only its main frame can invoke the preload bridge. Each remote WebContentsView runs separately with sandboxing, context isolation and no Node or application bridge. Normal views share persist:web. Private views get distinct volatile partitions. HTTP and HTTPS targets open in controlled views. Site permissions default to denial. Keep Electron updated and review navigation, downloads and provider policy before public distribution.

The main process applies migrations/001.sql to library.sqlite in Electron userData and upserts data/tamil.json records at startup. The evidence table indexes place and dates. The ranker reads the original in-memory collection. The item table holds history, bookmarks, downloads, drafts and named snapshots. Theme uses localStorage. No remote sync. The UI lists the latest 500 items per category.

## Model

The scope resolver maps accepted broad southern Indian aliases to a single Thanjavur reference point. A blank lens uses the population scenario in 1250. Ranges evaluate the final year. Context notes are descriptive only. The curated channel on each entry defines the proposed route. Coordinates are approximate longitude and latitude. Rebuild ui/land.js with node map.mjs using world-atlas Natural Earth land at 1:50m. The Atlas can separately fetch historical political polygons. See the worldwide model below.

engine.cjs defines the nine factor functions. The index is 100 times the square root of the product of each factor raised to its slider exponent, rounded. Each factor lies between zero and one. Exponents range from zero to three. Ineligible readings and arrivals score zero. An entry can describe an earlier practice even when its source date predates the lens by centuries. The time discount is 1 / (1 + years since evidence / 180).

The travel illustration uses straight-line distance at 25 km/day locally or 90 for Barus, plus two days per assumed relay. Each relay multiplies transmission by 0.78. These are illustrative constants without historical calibration. The route ignores seasonal winds, stops and actual itineraries.

The physical-source flag selects credibility and evidence defaults of 85 and 82 versus 70 and 58 for interpretive entries. These subjective tiers describe source proximity only. They cannot decide truth. Confidence scales evidence by the time discount and 0.42 for Barus or 0.68 locally. No basis for numeric belief is available. Preservation bias, conflicting accounts, translation, social exclusion and colonial or Eurocentric selection require human scrutiny. No model estimates those effects here.

## Worldwide model

ui/live.js connects Discover to world.cjs. An edit waits 550 ms or commits immediately on change. Response keys and render tickets prevent superseded requests from updating the active lens. The standard search uses the first gazetteer match and 15 km. Match choices and coordinates override that choice. Explicit date ranges provide the start and end of the catalogue interval. Public sources can time out, change format or return incomplete and imprecise dates.

collections.cjs validates and sorts snapshots. The distance factor is 1 / (1 + great circle distance in km / 25). The date factor is 1 / (1 + elapsed years / 50), skipping year zero. Their weighted product times 100 is a relevance index only. The system leaves personal exposure and belief unknown for raw records.

routes.cjs validates researcher annotations and applies an annual arrival gate, an end date and a direct reading restriction. Stop costs, occupational and language matches, literacy, trade and institution penalties contribute to a separate compatibility index. Source modifiers reduce only researcher-supplied confidence. Missing data adds no penalty and does not confer certainty. The channel year floors are broad sanity checks. Regional availability, provenance and calibration require human evaluation.

The SQLite item table also stores Collections and Boundaries. Dated maps use the last available snapshot at or before the selected year. The local cache stores projected shapes. Public research queries are kept in memory for one hour. Saved workspaces embed their collections including any supplied judgements. An offline evidence review runs locally. Optional model requests transmit both active lens profiles and up to twelve records per lens including associated evidence. No page contents, browsing history, private tab records or pinned lenses are attached automatically.
