# Internal API and connector contract

No listening application server is required. The shell uses window.bb.call(action, payload), returning a Promise. bb.listen receives tab state with active and split IDs or a keyboard action.

| Actions | Input and result |
| --- | --- |
| init | Returns factors, connector names and optional draft |
| rank | {p, weights, query} returns sorted evidence with parts, km, days, relays, exposure, confidence, credibility, evidence and nullable belief |
| open, go | {url, priv?, group?}. Only open creates private sessions |
| close, select, split | {id}. Select zero for research |
| back, forward, reload | Active page |
| group, mark | {group} labels active tab or bookmark |
| list, delete | {kind, name?} for library and workspace records |
| draft, save, export, import | Session object with p, compare, weights, query, notes, links. Save requires name. Import uses a file picker and returns a sanitized session |
| archive | {name, term} returns title, source and url rows |
| ask | {endpoint, model, key, question, context} returns plain text |

The p and compare objects contain string fields defined in ui/app.js. Example input for rank is `{"p":{"year":"1250","occupation":"merchant"},"weights":{"Distance":1.2},"query":"trade"}`.

## Adding a source

Add a trusted CommonJS file to connectors and restart. Its basename becomes the selector name. Export an async function accepting one keyword string and returning an array of {title, source, url} strings. Use a fixed public API host, bounded result count, timeout and the provider's required rate limits. The shell imposes a shared three-second minimum interval. Respect access terms and robots directives. Do not scrape restricted material. The included connector retrieves metadata without caching works.

Before promoting a finding, check the edition, rights, authorship, dating, geographic scope and counterevidence. Add an original summary following data/schema.json, assign a stable unique numeric ID, distinguish fact and inference and state missing information in limit. Use start and end for approximate evidence dates, kind for source classification and dating, source for attribution, primary for direct material evidence. Add tests and review regional assumptions in engine.cjs before broadening coverage. Imported sessions may contain their own unreviewed snapshots and route annotations. They cannot add executable connectors.

## Worldwide retrieval

The world IPC action accepts a payload with an action field. places takes name. nearby takes numeric lat, lon, radius (1 to 250 km), from and to (integer years from -1000000 through the current year, excluding zero), and layer (sites, P569, P570, published, created, formed or event). related takes a Wikidata Q ID. trends takes numeric year and code (two capital letters or GLOBAL). saveResearch opens a JSON save dialog.

world.cjs allows up to four active requests and keeps up to 32 responses in memory for an hour. Annual requests run sequentially with a 1.6 second pause. The parser requires the requested canonical URL and market and rejects redirects. Changed markup may yield empty lists. No restricted Explore endpoint is queried. Wikidata results use a 300-statement inner limit before joining types and a 1200-row outer cap. These are partial samples, not a census. Date precision and qualifiers require checking the original item. The local radial plot projects points about the selected coordinates. relations.cjs follows up to 120 direct links on selected properties, without assuming historical validity. Exported snapshots include the source and export time.

## Desktop 0.3 additions

The nearby payload also accepts language and offset. The UI exposes pages 1 through 11 and language tags such as en, ta or fr with English fallback. A combined search issues separate site, birth and death requests. The inspect action accepts id and kind and returns time metadata, qualifiers, references and revision links. The books action accepts corpus, terms, from and to and checks that the response contains one observation per requested year.

The shell uses keep and validateCollection with a serialized collection. collections lists retained snapshots. The borders action takes a signed year. The permissions action takes a tab id, HTTPS origin and permission names. The transfer action takes a download name and pause, resume or cancel. These actions require the trusted main frame. Provider chat is opt-in.

A worldwide collection contains label, lat, lon, radius, from, to, layer, language, offset, accessed, sources, failures and rows. Each row has id, title, place, types, kind, layer, year, lat, lon and optional route. The canonical entity URL is rebuilt from its Q ID. Source inspection requires a live connection to Wikidata. The executable validators in collections.cjs and routes.cjs define the import format.
