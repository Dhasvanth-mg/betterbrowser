# Feature tracker

## 2026-12-21 | Clone betterbrowser

In progress. Verify that the workspace is a Git checkout connected to Dhasvanth-mg/betterbrowser and check for remote branches.

Completed. Git cloned into the workspace. Verified origin and local main with git remote and git status. git ls-remote succeeded with no refs, so there were no project files to check out. No clone work remains.

## Better Browser initial application
In progress. Deliver a desktop browser and evidence-based historical research workspace. Acceptance requires real browsing, editable lenses, ranked cited results, a grounded dataset, tests and developer documentation. Remaining work includes implementation, verification and tracking wider coverage and advanced features.

Initial version built and verified on Windows. Electron desktop browsing, tab groups, private partitions, split views, library, SQLite workspaces, JSON exchange, timeline, search, comparison, atlas, daily topics, source inspection, weights, archive search and optional chat adapters are implemented. Included setup, schema, migration, API, architecture and roadmap.

Clean setup passed seven unit tests and desktop smoke checks covering research views, local navigation, live HTTPS, absence of page Node and bridge access, private history exclusion, split bounds, bookmarks, saved workspaces and JSON round trip with stubbed dialogs. Internet Archive metadata returned live results. Windows launcher opened Better Browser. Provider formats tested with mocks. Live models, full download workflow and broad site compatibility remain unverified.

Wider request remains open. Seven entries cover a single delta reference area for 1200 to 1270 CE. Ranking constants are uncalibrated, belief is unknown and some lens fields are notes only. No reviewed misconception or consensus records, dynamic borders, validated route networks, general historical graph, embedded media collection or global coverage. See roadmap.md for remaining data, browser hardening and distribution work.

## Historical trends and knowledge maps
In progress. Expand beyond the pilot with dated public source retrieval, trend charts and mapped knowledge across selectable time periods. Verify live sources, time filters, provenance and missing coverage. Remaining work includes connector selection, implementation and tests.

Location follow-up in progress. Accept worldwide place names and coordinates, verify multiple regions and distinguish geographic gaps from empty history.

Trends outcome. Implemented on-demand collection of Google Year in Search annual rankings, category filtering, multi-year rank tables and JSON export. Verified global 2001 and India 2023 and 2024, including multi-year filtering. Country coverage varies and no local raw query logs or pre-internet searches are inferred. The annual export button uses the tested shared file writer but was not independently exercised.

Worldwide location outcome. Added place disambiguation, world map and direct coordinate selection, signed year ranges, site/event, birth and death layers, radial plots, type filters, linked Wikidata exploration and JSON record export. Live checks returned data for Thanjavur, Paris, Rome and London and geocoded Kyoto. Eleven tests passed. Desktop smoke verified live geocoding, rankings, map points, related records and map export using a stubbed save dialog. No universal coverage, historical border inference or automated exposure ranking from raw records. Source limits and sparse data remain. Earlier roadmap stays open.

## Universal research and remaining features
In progress. Extend worldwide retrieval into the main research workflow, address coverage gaps and verify end to end. Acceptance includes cross-region and time support, transparent uncertainty and regression checks. Review outstanding roadmap and report remaining limits.

Focus follow-up in progress. Prioritize working integrations and live verification within the universal research request.

## 2026-12-22 | Chicago 1973 screenshot
In progress. Fix the primary lens so any chosen place and year trigger appropriate data and timeline changes without requiring manual collection setup. Test Chicago 1973 in Discover and open the updated app, preserving existing user work.

Chicago outcome verified. The older running shell had editable fields but only queried the regional collection. Replaced the fixed 1200 to 1270 slider and pilot-only lookup in Discover with direct geocoding, location disambiguation, geographic radius, signed year entry, year steps, saved records and stale-response checks. A live smoke test changed the actual Chicago controls to 1973, 1974 and back. It returned 19, 25 and 19 catalogue statements within 15 km and preserved urban and limited-literacy selections. The new packaged window opened with the existing Chicago 1973 draft and reported 19 records. Left the earlier session intact. The original launcher now prefers the new build.

Universal research and focus follow-up outcome. The Windows 0.3 build combines worldwide collections with Discover, Daily life, Compare, Atlas, Weights and Assistant. Added dated map snapshots, seven retrieval layers, paging and preferred languages, revision and precision inspection, interactive relationship graph export, print trends, three more archive connectors, artwork viewing, source annotations, optional bias assessments, six pinned comparisons, offline keyword review, per-tab permission controls, download management and Windows packaging.

Verification on December 22 included 21 unit tests, desktop smoke and the live packaged suite. Checked a completed local file download, HTTPS permission UI, annual Indian search lists, printed terms, graph traversal, artwork, local evidence review, workspace round-trip, a cited route fixture and earlier boundary snapshot. Queried publication, creation, founding and venue layers around Paris and a French second page. Checked century precision and missing references on a Rome record. Desktop file tests used isolated profiles and controlled dialog paths. No live Ollama service or external model was tested. The package uses a separate Chromium session directory from development and shares research storage.

The broader request remains partly open. The records do not establish universal historical exposure. Specialist-reviewed reconstruction still covers only the small pilot. Global personal access requires evidence and user judgements. Some data is missing or rounded. Maps are estimates. Transcript-level AI accuracy, automatic historical routing, regional channel validation, hardware access, download pause and resume and signed distribution remain unverified or outstanding. See roadmap.md.

## 2026-12-22 | Lived information and life histories
In progress. Replace catalogue-only discovery with a worldwide, time-specific media and conversation feed. Add editable, dated residences, education and other influences, and a traceable knowledge map. Acceptance includes meaningful Chicago 1973 evidence, multiple regions, profile changes, persistence and verification in a Windows build. Preserve outstanding coverage and review work.


## 2026-12-22 | Run the app
In progress. Launch the current Windows app. Acceptance: a Better Browser window opens and stays running. The lived information and life histories request above stays open.

Outcome. Launched from source with npm start; window "Better Browser 0.4 · Chicago · 1973 CE · Everyday life" opened. npm test passed 30 of 30. Smoke and in-app interaction were not run. The packaged 0.4.0 build under out is older than media.cjs and world.cjs.


## 2026-12-22 | Make the app work properly
In progress. Read all docs, find defects by running tests, smoke and live checks, fix them, finish the lived information and life histories work where it is incomplete, and rebuild. Acceptance: tests and smoke pass, main views work when exercised, packaged build matches source. Earlier open requests remain open.

Outcome. Read README and all docs. Exercised research pages, several places and years, invalid input and web browsing. Built: lookups beyond four at once now wait, newest first, instead of failing; archive results for years from 1500 show before the slower catalogue lookup finishes; README version corrected. Verified: 31 unit tests (new queue test failed before the fix), offline and live desktop smoke, a stubbed slow-catalogue check of the early results, package rebuilt and opened.
Limitations and outstanding. Wikidata lookups can still take up to about a minute (Kyoto 794). Small places return few records. Early archive results do not apply before 1500. Superseded searches are queued or left running, not cancelled. Empty year silently means 1250. The lived information and life histories request is not closed: coverage and specialist review remain open, as do earlier roadmap items.

## 2026-12-22 | OSINT direction
Proposal only, nothing built. Question: how to make Better Browser a strong OSINT tool. Suggested order: (1) evidence capture with timestamp and hash, (2) cases with entities, links, timeline, map and source grading, (3) public source connectors, (4) hardening and leak warnings before use on hostile sites. Acceptance to be agreed. Remaining work: user to choose scope and investigation type. Earlier requests stay open.

## 2026-12-22 | Evidence capture and cases
In progress. Scope is steps 1 and 2 of the OSINT direction. Capture the current page (screenshot, page archive, URL, UTC time, SHA-256) with one key, and check the hashes later. Cases hold entities, graded links citing captures, a timeline and a map, stored locally. Acceptance: unit tests, desktop smoke covering capture, tamper detection, case editing and persistence, packaged build. Not in scope: connectors, image verification, report export, encryption, proxy support.

Outcome. Built: Capture button and Ctrl+Shift+S (visible screen, MHTML, URL, UTC time, SHA-256), file check, Cases page with entities, evidence-cited graded links, timeline, map, notes, and README section. Verified: 34 unit tests including tamper, failed-capture cleanup and citation rules; desktop smoke capturing a local page through the toolbar button and building a case, with screenshot review; packaged exe smoke.
Limitations and outstanding. Screenshot covers the visible area only. Ctrl+Shift+S itself was not exercised, only the button. Live complex sites were not captured. Entities and links cannot be edited in place, only removed and added. Hashes are stored beside the files, so they are not forensic proof. No encryption, proxy support, report export, connectors or image checks.

## 2026-12-22 | Article cross-reference and news filters
In progress. A button on an open article finds other coverage and shows it by political lean and by country, with a headline ticker, economic and social impact angles and related world events. Acceptance: live search returns grouped coverage for a real topic, lean labels are sourced as editable judgements with unknown outlets left unrated, failures are visible, tests and packaged build pass. Assumption: "news tickers" means a live headline strip, not stock prices.

## 2026-12-22 | Integrate gods-eye-view
In progress. Bring the features of github.com/bilawalsidhu/gods-eye-view into Better Browser. Acceptance: licence allows the reuse and is credited, required keys and third party terms are stated, the features open from the app and are verified in it, and the existing security boundaries for remote content are kept. Remaining work: review the repository, choose what to port, implement and test. The cross-reference request above stays open and is built first.

## 2026-12-22 | Outcome: cross-reference and gods-eye-view

Cross-reference built: toolbar button and page, searches per political lean plus international, economic and social angles, headline word comparison, related names, headline ticker, editable outlet ratings, optional model analysis. Verified: unit tests, desktop smoke with canned feeds, live runs returning all five sides and international headlines, date range enforced live. Limits: headlines only; lean labels are unreviewed judgements; Google News rate limited this computer after repeated testing; GDELT timed out or refused in every live run, so non-English worldwide coverage is unproven; model analysis not run against a model; ticker is headlines, not stock prices.

gods-eye-view integrated: pinned commit installed by npm run gods-eye:setup into ignored vendor folder with install scripts disabled, server started and stopped by the app, keys in the environment withheld, God's Eye page and location links. Verified: globe rendered in a tab, flew to Chennai from a link, was captured as evidence, one history entry; packaged exe started its server. Limits: first start after install exceeded three minutes and failed once, later starts 6 to 24 seconds; individual data layers, keys and photorealistic 3D not exercised; microphone and location cannot be granted to its http address, so voice will not work.

Package: app files rebuilt and packaged smoke passed. An app window that was already open still runs the previous code until restarted.

## 2026-12-22 | Commit and push
In progress. Commit the project and push to origin. Acceptance: no secrets, dependencies, installed third party code or build output committed, and origin matches the local branch. Remaining work: review, commit, push, confirm.

Outcome. Committed 65 files as e2853cc and pushed to origin main, the first commit in the public repository. Verified: 43 unit tests passed before committing, a search for keys and personal paths found none, and the remote main hash matched the local one. Excluded: node_modules, out and vendor. Setting up automatic commits after future changes was not done.

## 2026-12-22 | macOS version
In progress. Make Better Browser work on macOS, on a separate `macos` branch; main stays as it is. Scope: Command-key shortcuts and a normal Mac menu, shortcut labels, system font, double-click launcher and setup script, a .app build, God's Eye lookup from the .app, README. Acceptance: unit tests and desktop smoke pass on this Mac, the built app opens, Windows behaviour is unchanged by reading the code. Earlier requests stay open.

Outcome (branch `macos`). Built: Command+L, T and W inside web pages; a Mac application and Window menu; Mac shortcut labels and system font; `Better Browser.command` and `setup.sh`; `npm run package` builds `Better Browser.app` with renamed helpers and an ad hoc signature; God's Eye folder found from the .app. The list of packaged files moved to `package-files.cjs`, shared with the Windows packager. Verified on an Apple M4 Mac: 43 unit tests; desktop smoke from source and from the built .app; signature check; the launcher opened the app; a temporary test showed Command+W closes a tab and Control+W does not; `setup.sh` ran through.
Limitations and outstanding. Double-clicking from Finder was not tried. God's Eye View was not installed or started on the Mac. Command+Shift+S was not pressed. The app is not signed or notarised for other computers. Windows was not run after the packager change.
