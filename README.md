# Better Browser

A Windows and macOS desktop browser with a local historical research collection. Version 0.4 looks up worldwide dated records in Discover and includes a curated Kaveri delta case study from 1200 to 1270 CE. The default lens is a merchant in 1250. No account or model is required.

## Start exploring

Open Better Browser.exe from the complete Windows build directory, or Better Browser.app from the Mac build. In Discover, type a place such as Chicago and a year such as 1973. Wait briefly or press Enter. The first place match supplies coordinates. Check Matching places if several towns share a name. You can also enter decimal latitude and longitude. Change the radius, use the year buttons or drag the timeline. Editing a date outside a snapshot starts a new location search. The search field filters the returned page by keywords. Use World research for additional record layers and pages.

For worldwide searches the app sends the place name to Open-Meteo and a geographic and date query to Wikidata. Results are unreviewed. A building may have its modern name and several different date statements. Dates & references retrieves precision, qualifications and attached sources. Use Add transmission evidence to record a cited claim, journey, limitations and optional researcher judgements. Save a workspace to preserve the record set. Copy the first lens to the second in Compare and change literacy or language to explore a supported route. Pin up to six additional perspectives.

Atlas can load a regional boundary reconstruction at or before the selected year. The actual snapshot date is displayed. [Historical basemaps by André Ourednik and contributors](https://github.com/aourednik/historical-basemaps) are retrieved on demand under [GPL 3](https://github.com/aourednik/historical-basemaps/blob/master/LICENSE). These snapshots omit many settlements and do not establish precise local borders.

## Development

Install Node 22.14 or newer with npm. In PowerShell, run `./setup.ps1` once, then `npm start`. The Windows launcher `Better Browser.cmd` uses the installed Electron binary. Alternatively run `npm ci`, `npm test` and `npm run smoke` individually. The first Electron launch may download Chromium. Set BB_LIVE to 1 to include external sources, the artwork viewer and Chicago regression. Run npm run package on Windows to assemble the unsigned executable and runtime under out. Close that build before rebuilding. The packaged application uses a separate Chromium profile from the development shell. Both read the same local research database.

On a Mac, run `./setup.sh` once, then `npm start` or double-click `Better Browser.command`. `npm run package` on a Mac builds `Better Browser.app` under out. It is signed only for that computer, so it is not fit to hand to someone else.

Use the upper address field for websites or Google searches. Ctrl+T starts a new search, Ctrl+L selects the address, Ctrl+W closes the current page. On a Mac use Command in place of Ctrl. Select Better Browser to return to research. Group names sort tabs together. Choose a second page under Split. The left page owns the toolbar.

In Discover, search “What lies beyond my kingdom?” and inspect the Barus entries. Compare a merchant with a farmer, then change literacy to None. Direct reading drops to zero while secondhand access remains possible. Switch to Comparative perspective to see the source description beside each inference. Searching uses keywords, so try “trade” if a longer question misses relevant results.

Save workspace captures notes, active and pinned lenses, their evidence, weights, search and up to 50 public tab URLs. Reusing a name replaces that snapshot. JSON exports are plaintext and may contain sensitive URLs. Import accepts files up to 12 MB. Private tabs use individual memory partitions and skip library records. Downloads saved to disk remain there. Research notes and searches in the shell are always local and persistent. Site permissions start denied. Use the gear on an HTTPS page to enable location, notifications or media for that tab and origin. Reload after changes. This development browser has no automatic security updates or independent security audit.

Archives searches Internet Archive, Open Library, Wikidata and Art Institute of Chicago metadata. Public domain artwork previews are loaded from the museum on demand. Assistant supports local keyword review without a model. Optional chat uses an installed Ollama model at localhost or a full HTTPS chat completions endpoint. Enter the installed model name. Only send research to providers you trust. Check all responses against the cited records.

## Cases and evidence

Open a web page and press Capture or Ctrl+Shift+S (Command+Shift+S on a Mac). The app saves the visible part of the screen and an MHTML page archive, with the address, UTC time and a SHA-256 hash of each file. Check files reports whether either file has changed or gone missing since. The hashes live in the local database, so this detects accidental or casual changes and is not proof against someone who controls the computer.

On the Cases page, create a case before capturing so new captures are filed in it. Add people, organisations, domains, places and events, then link them. Each link cites at least one capture and is graded for source reliability (A to F) and information credibility (1 to 6). Dated entities and captures form the timeline, and entities with coordinates appear on the map. Captures and cases are stored unencrypted under the evidence folder and library database, including captures taken from private tabs.

## Cross-reference a story

Open an article and press Cross-reference. The app takes the headline, lets you edit the search words, and shows coverage grouped by political lean and by country, with a ticker of world and business headlines, headlines on economic and social impact, and names that recur alongside the story. It sends the search words to the Google News RSS feed, which Google offers for personal, non-commercial feed readers, and to GDELT, which often rate limits or times out and says so when it does.

It compares headlines only, not article text. The lean labels in [data/outlets.json](data/outlets.json) are rough judgements written for this app, mostly on the US spectrum, and are not an official or independent rating. Change them on the page. Many outlets and most countries are unrated, and finding nothing from one side does not show that it did not cover the story. The optional model analysis sends the headlines to local Ollama or the endpoint you enter.

## God's Eye View

[God's Eye View](https://github.com/bilawalsidhu/gods-eye-view) by Bilawal Sidhu is a live 3D globe of aircraft, satellites, earthquakes, public cameras, weather and more. It is a separate MIT licensed app, installed beside Better Browser rather than copied into it. Install it once, from the Better Browser folder:

```powershell
npm run gods-eye:setup
```

This downloads a fixed, reviewed version into `vendor/gods-eye-view` with install scripts disabled. Open it from the God's Eye page, from the 3D globe link beside a looked-up place, or from a case entity with coordinates. Better Browser starts its server on this computer and stops it on exit. Provider keys already in your computer's environment are withheld from it; enter keys in its own settings panel if you want the features that need them, and check the cost first. Its data feeds carry their own terms, several for personal or non-commercial use only. See its DATA_SOURCES.md.



Seven research entries draw from four sources. They distinguish inferred encounters from records. See [NCERT on Kaveri agriculture](https://philoid.com/ncert/chapter/gees203), [UNESCO on temple sites](https://whc.unesco.org/en/list/250), [the Met bronze catalogue](https://www.metmuseum.org/art/collection/search/39329) and [the Barus inscription edition, entry 13](https://bookshop.iseas.edu.sg/account/downloads/get/10527#page=15). Modern descriptions of objects are not eyewitness accounts. Neither contact in 1088 nor survival of an object establishes circulation in 1250.

Read the [architecture and scoring notes](docs/architecture.md), [API and connector contract](docs/api.md), [schema](data/schema.json), [roadmap](docs/roadmap.md) and [verification log](docs/feature-tracker.md).

## World research

Open World research to go beyond the local pilot. Find a village or city and select the intended match, click the world map, or enter decimal coordinates. Place lookup uses [Open-Meteo and GeoNames](https://open-meteo.com/en/docs/geocoding-api) under CC BY 4.0. Names and country codes are modern. For a historical settlement use coordinates if its name has changed. A request sends the entered place name to the geocoder or coordinates and dates to Wikidata.

For example, enter latitude 41.9 and longitude 12.49, radius 4 km, dates -700 through -1. Choose Map records, filter by type and select a point. Map connections follows outgoing Wikidata statements, including links to people, institutions, subjects and works. These links are not dated evidence of knowledge transmission. Test births and deaths as separate layers. Dates use negative integers for BCE with no year zero. A single-year search can be sparse. Try longer periods and smaller radii if the service times out.

Search trends retrieves [Google Year in Search](https://trends.withgoogle.com/year-in-search/) public annual lists starting in 2001 where published. Select a market by country code or GLOBAL. Filter multiple years to see ranks for a term in each category. The archive has gaps. Coordinates alone reset the market to GLOBAL. The server receives only market and year. Keep Google Trends attribution and check source terms before reusing results.

Book trends uses [Google Books Ngram Viewer](https://books.google.com/ngrams/info) to compare up to five case-sensitive terms between 1500 and 2022 in supported corpora. This is a publication frequency series. It cannot establish local readership, oral transmission or historical search behaviour.

Use the export buttons to retain collected JSON with source URLs. These files are evidence snapshots, separate from importable workspaces. Public results are unreviewed and never change the curated exposure model.
