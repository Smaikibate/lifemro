# aircraft-lookup

Prototype aircraft lookup for the Global Aerospace Maintenance PWA. It is a
standalone ES module — this folder was deliberately kept out of
`/workspace/lifemro/` so it can be copied in later.

One search field accepts either a **registration** (for example `LZ-FBA`,
`D-AIBL`, `N404UP`, `G-EZBZ`) or an **MSN** (for example `1930`, `28494`).
`lookup(query, { manufacturer })` detects which one you typed, tries that
lookup first, and falls back to the other. It always returns an **array** of
matches; a single match is safe to auto-fill, and several matches should be
shown as a picker (an MSN is not unique across manufacturers).

```js
import { lookup, LookupError } from "./lookup.js";

try {
  const matches = await lookup(input, { manufacturer }); // manufacturer is optional
  if (matches.length === 1) autoFill(matches[0]);
  else showPicker(matches);
} catch (err) {
  if (err instanceof LookupError && err.code === "not_found") show("Aircraft not found");
  else if (err instanceof LookupError && err.code === "network") show("Lookup failed — check the connection");
  else show(err.message);
}
```

Each match looks like:

```js
{
  registration, type, icaoType, manufacturer, model,
  operator, owner, hex, msn,
  photoUrl,   // optional, use as <img src>; do not re-host
  photoCredit,// show next to the photo when present
  source      // e.g. "adsbdb+hexdb", "wikidata+adsbdb"
}
```

Internals (also exported): `lookupAircraft(reg)`, `lookupByMsn(msn, { manufacturer })`,
`detectQueryType(query)`, `LookupError`.

Timeout is 8 seconds by default (`options.timeoutMs`). Registrations are
normalised to uppercase and a hyphen is inserted for known national prefixes
when the user types `LZFBA` instead of `LZ-FBA`.

## Chosen sources and why

**Registration (and ICAO hex): [adsbdb](https://www.adsbdb.com/) first, [hexdb](https://hexdb.io/) as fallback, merged in parallel.**

Both are free, need no API key, and — measured from this environment with
`Origin: https://smaikibate.github.io` — return `Access-Control-Allow-Origin: *`,
so a static GitHub Pages PWA can call them directly from the browser. They
cover type, ICAO type, manufacturer, operator/owner and Mode-S hex. Neither
returns an MSN, and neither can search by MSN (probed: unknown query params
are rejected).

adsbdb is preferred for identity fields (owner country, consistent types).
hexdb fills gaps, especially photos: `D-AIBL` has no photo on adsbdb but does
on hexdb. Photos already present in those responses are used; they can be
shown in an `<img>` tag (no extra CORS needed for images).

**MSN: [Wikidata](https://query.wikidata.org/) SPARQL (CC0, CORS `*`), plus an optional OpenSky-derived local index.**

No free public API that we could call from the browser offers an MSN search:

| Source | MSN search? | Notes |
| --- | --- | --- |
| adsbdb | No | Registration / hex only |
| hexdb | No | Registration / hex only; no serial field |
| FreeFlightMap | No | Registration only (has a `serial` field, often `null`); 2 req/min without a key — too tight as a primary source |
| OpenSky aircraft DB | Yes, in the CSV (`serialnumber`) | No REST lookup; file is tens of MB; official site TLS failed from this environment; unlicensed / “as is” |
| Flightradar24 | Paid API only | Scraping is forbidden (ToS 2.3). Explorer plan from **$9/month**, 30,000 credits, 10 queries/min |
| ADS-B Exchange | Paid API only | Personal Use API **$10/month** for 10,000 requests; commercial needs a licence |
| AirNav Radar (“Aviation Radar”) | Paid API only | Rebrand of RadarBox. Credit-per-query, plans from **10,000 credits/month at $0.012/credit (~$120/month)**. No keyless public API. Do not scrape the site |
| Airfleets / rzjets / Planespotters fleet pages | No public MSN API | Scraping would violate typical site ToS; not used |
| Wikidata | Yes (`wdt:P2598`) | CORS `*`, CC0, works in the browser. Coverage is sparse (~2,500 airframes with both a registration and a serial) and sometimes historical |

So MSN lookup uses Wikidata, then enriches a hit by registration via
adsbdb/hexdb (hex, photo, current type) **only when the live record looks
like the same airframe**. That avoids attaching a reused tail’s current
identity to a historical MSN (for example Boeing 747 MSN 19643 “Clipper
Victor” / `N736PA` vs the Mooney that holds `N736PA` today).

For production-quality MSN coverage, build a compact index from the OpenSky
CSV and pass it in:

```bash
node build-msn-index.js /path/to/aircraftDatabase.csv msn-index.json
```

```js
await lookup("1930", { manufacturer: "Airbus", msnIndexUrl: "./msn-index.json" });
```

OpenSky’s aircraft database is unlicensed and offered “as is”; it is not
covered by OpenSky’s tracking terms. If you use it, cite Schäfer et al.,
“Bringing Up OpenSky…”, IPSN 2014. The full CSV is too large to fetch from
the PWA on every search.

## CORS results

Measured 28 Nov 2026 with
`curl -H 'Origin: https://smaikibate.github.io'`.

| Endpoint | HTTP | `Access-Control-Allow-Origin` | Browser-direct? |
| --- | --- | --- | --- |
| `https://api.adsbdb.com/v0/aircraft/{reg\|hex}` | 200 / 404 | `*` | Yes |
| `https://hexdb.io/api/v2/aircraft?registration=` | 200 (empty list if none) | `*` | Yes |
| `https://hexdb.io/api/v2/aircraft/{hex}` | 200 / 404 | `*` | Yes |
| `https://api.freeflightmap.com/v1/aircraft?registration=` | 200 | `*` | Yes, but 2 req/min anonymous |
| `https://query.wikidata.org/sparql` | 200 | `*` | Yes |
| `https://api.planespotters.net/pub/photos/reg/{reg}` | 200 with a contact User-Agent / browser Origin | `*` | Yes, with conditions (see below) |
| `https://airport-data.com/api/ac_thumb.json` | 200 | **missing** | No (image URLs can still be used as `img src`) |
| `https://opensky-network.org/…` | TLS error from this environment | — | Not usable here as a live API |

## Terms, limits, attribution

**adsbdb** — free, no key. Rate limits (rolling 60 s): 512+ requests → 60 s
block; 1,024+ → 300 s block. Aircraft data credited to Planebase; photos to
airport-data. Flight-route data may not be copied into other databases
(this module does not use routes). API server is MIT-licensed.

**hexdb** — free, no key, no written rate limit on the public docs (they
report millions of daily requests). Attribute hexdb.io for data and photos
hosted there.

**Wikidata** — [CC0](https://www.wikidata.org/wiki/Wikidata:Licensing). Send
a descriptive User-Agent with contact URL from non-browser clients (the
module does this under Node). From the PWA the browser’s own User-Agent and
`Origin` are enough.

**Planespotters.net public photo API** — free, no key, CORS-enabled, but
**not used by default**. If you opt in later:
`GET https://api.planespotters.net/pub/photos/reg/{reg}` or `/hex/{hex}`.
You must credit the photographer next to the image, link the thumbnail to
the `link` URL (no `rel="nofollow"`), load images from their URLs (no
re-hosting or proxying), cache JSON for at most 24 hours, and not use the
data to train ML models. Browser calls need a real `Origin`/`Referer`;
non-browser clients need a unique User-Agent with a contact URL or email.
Generic `curl` User-Agents are rejected with 403.

**Flightradar24 / ADS-B Exchange / AirNav Radar** — paid; website scraping
is not acceptable. Prices noted above.

**Airfleets, rzjets** — no public API; not used.

## Attribution text to show in the app

> Aircraft details are looked up from [adsbdb](https://www.adsbdb.com/)
> (Planebase) and [hexdb.io](https://hexdb.io/), and manufacturer serial
> numbers from [Wikidata](https://www.wikidata.org/) (CC0). Photos remain
> copyright of their owners; when a credit is shown next to a photo, keep it
> visible. This app is not affiliated with those services.

If you later add an OpenSky-built index, also cite Schäfer et al., IPSN 2014,
and if you add Planespotters photos, show the photographer’s name and link
the thumbnail to the Planespotters photo page.

## Live test results

Run `node test.js` in this folder. Results from 28 Nov 2026 (Europe/Paris):

| Query | Detected as | Result |
| --- | --- | --- |
| `LZ-FBA` / `lzfba` | registration | Bulgaria Air Airbus A319-112, hex `451E8B` |
| `D-AIBL` | registration | Lufthansa / Lufthansa CityLine Airbus A319-111, hex `3C644C`, photo filled from hexdb |
| `G-EZBZ` | registration | easyJet Airbus A319-111, hex `4010EE` |
| `N404UP` | registration | UPS Boeing 757-24APF (`B752`), hex `A4BD4D` |
| `N12345` | registration | not found (example tail is not in adsbdb/hexdb) |
| `4010EE` | registration (hex) | same airframe as `G-EZBZ` |
| `1930` | MSN | `F-GXLI`, Airbus A330-743L (Beluga XL); manufacturer hint “Airbus” keeps it, “Boeing” → not found |
| `28494` | MSN | `EI-STV`, Boeing 737-400 |
| `19643` | MSN | historical Clipper Victor (`N736PA`); live Mooney now on that tail is **not** merged |
| `1000` | MSN | locomotives on Wikidata are excluded (query requires aircraft registration P426) |

`msn` is usually empty on pure registration lookups, because adsbdb and hexdb
do not publish a serial number.

## File paths

- `/workspace/aircraft-lookup/lookup.js` — the module
- `/workspace/aircraft-lookup/test.js` — unit + live tests
- `/workspace/aircraft-lookup/build-msn-index.js` — OpenSky CSV → JSON index
- `/workspace/aircraft-lookup/package.json`
- `/workspace/aircraft-lookup/README.md`
