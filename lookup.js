/**
 * Browser-safe aircraft lookup by registration or manufacturer serial number (MSN).
 *
 * Public entry: lookup(query, options) — auto-detects MSN vs registration,
 * returns an array of matches (one match is safe to auto-fill).
 *
 * lookupAircraft and lookupByMsn are exported for tests and for a UI toggle,
 * but the app should call lookup().
 */

const ADSBDB = "https://api.adsbdb.com/v0/aircraft/";
const HEXDB_REG = "https://hexdb.io/api/v2/aircraft?registration=";
const HEXDB_HEX = "https://hexdb.io/api/v2/aircraft/";
const WIKIDATA_SPARQL = "https://query.wikidata.org/sparql";
const DEFAULT_TIMEOUT_MS = 8000;
const UA = "LifeMRO-lookup/0.1 (+https://smaikibate.github.io/lifemro/)";

// ICAO registration prefixes, longest first. Used to insert a hyphen when the
// caller types "LZFBA" instead of "LZ-FBA". US N-numbers and most JA/HL tails
// are left unhyphenated.
const REG_PREFIXES = [
  "VPB", "VPC", "VQB", "VQC", "CG", "CF", "CI",
  "9H", "9A", "9M", "9V", "8Q", "7T", "6V", "5B", "5Y", "4X",
  "A6", "A7", "A9", "CN", "CS", "EC", "EI", "ES", "EW",
  "HA", "HB", "HL", "HS", "HZ", "JA", "JY", "LN", "LV", "LX", "LZ", "LY",
  "OB", "OE", "OH", "OK", "OM", "OO", "OY", "P4", "PH",
  "PP", "PR", "PS", "PT", "RA", "RF", "RP", "SE", "SP", "ST", "SU", "SX",
  "T7", "TC", "TF", "TS", "UR", "VH", "VN", "VT",
  "XA", "XB", "XC", "YK", "YR", "YU", "ZK", "ZP", "ZS", "ZT", "ZU",
  "PK", "B", "C", "D", "F", "G", "I", "S", "2", "3A",
];

export class LookupError extends Error {
  /**
   * @param {"not_found"|"network"|"invalid"} code
   * @param {string} message
   * @param {{ cause?: unknown }} [opts]
   */
  constructor(code, message, opts = {}) {
    super(message, opts.cause !== undefined ? { cause: opts.cause } : undefined);
    this.name = "LookupError";
    this.code = code;
  }
}

export function normalizeQuery(input) {
  return String(input ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/[.,]/g, "");
}

/** Strip a leading "MSN", "S/N", "SN", "SERIAL" label. */
export function normalizeMsn(input) {
  const s = normalizeQuery(input);
  return s.replace(/^(MSN|S\/N|S\/N|SN|SERIALNO|SERIAL|SER)[:#\-]*/i, "");
}

/**
 * Detect whether a query looks like a registration (or ICAO hex) or an MSN.
 * @param {string} input
 * @returns {"registration"|"msn"|"empty"}
 */
export function detectQueryType(input) {
  const raw = String(input ?? "").trim();
  if (!raw) return "empty";
  const s = normalizeQuery(raw);
  const msn = normalizeMsn(raw);

  // US N-number: N + 1–5 chars, letters I and O not used.
  if (/^N[1-9][0-9]{0,4}[A-Z]{0,2}$/.test(s) && !/[IO]/.test(s.slice(1))) {
    return "registration";
  }

  // Hyphenated tail: LZ-FBA, D-AIBL, G-EZAA, 9H-ABC, 2-ABCD, C-GUTN.
  // Digit-digit tails like "59-1481" are treated as serials (military / c/n),
  // unless the second character is a letter (9H-, 4X-, 5B-).
  if (/^[A-Z0-9]{1,4}-[A-Z0-9]{1,5}$/.test(s)) {
    if (/^[0-9]+-[0-9]+[A-Z0-9]*$/.test(s)) return "msn";
    return "registration";
  }

  // 6-char ICAO hex that contains a letter — all-numeric 6-char is left as MSN
  // first (Boeing c/n can be 5–6 digits) and can fall back to hex lookup.
  if (/^[0-9A-F]{6}$/.test(s) && /[A-F]/.test(s)) return "registration";

  // Mostly-numeric MSN, optional / or - suffix (19643/11, 340A-016).
  if (/^[0-9]{2,8}([\/-][0-9A-Z]{1,8})?$/.test(msn)) return "msn";
  if (/^[0-9]{3,8}[A-Z][0-9A-Z\-]*$/.test(msn)) return "msn"; // e.g. 340A-016

  // Unhyphenated tail that matches a known prefix (LZFBA, DAIBL).
  if (hyphenateRegistration(s) !== s) return "registration";

  // Any other short alphanumeric with a letter is treated as a tail.
  if (/[A-Z]/.test(s) && s.length <= 10) return "registration";

  return "msn";
}

/**
 * Insert a hyphen after a known national prefix when the user omitted it.
 * @param {string} normalized uppercase, no spaces
 */
export function hyphenateRegistration(normalized) {
  const s = normalizeQuery(normalized);
  if (!s || s.includes("-")) return s;
  if (/^N[1-9]/.test(s)) return s;
  if (/^(JA|HL)[0-9]/.test(s)) return s; // typically written without a hyphen
  for (const prefix of REG_PREFIXES) {
    if (s.startsWith(prefix) && s.length > prefix.length + 1) {
      const rest = s.slice(prefix.length);
      if (prefix === "CG" || prefix === "CF" || prefix === "CI") {
        return `C-${prefix.slice(1)}${rest}`;
      }
      if (prefix === "VPB" || prefix === "VPC" || prefix === "VQB" || prefix === "VQC") {
        return `${prefix.slice(0, 2)}-${prefix.slice(2)}${rest}`;
      }
      return `${prefix}-${rest}`;
    }
  }
  return s;
}

/** Candidate strings to try against registration APIs, most likely first. */
export function registrationCandidates(input) {
  const s = normalizeQuery(input);
  if (!s) return [];
  const out = [];
  const add = (v) => {
    if (v && !out.includes(v)) out.push(v);
  };
  if (s.includes("-")) {
    add(s);
    add(s.replace(/-/g, ""));
    return out;
  }
  const hyphenated = hyphenateRegistration(s);
  add(hyphenated);
  add(s);
  return out;
}

function emptyRecord() {
  return {
    registration: null,
    type: null,
    icaoType: null,
    manufacturer: null,
    model: null,
    operator: null,
    owner: null,
    hex: null,
    msn: null,
    photoUrl: null,
    photoCredit: null,
    source: null,
  };
}

function isBrowser() {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function baseHeaders(extra = {}) {
  const headers = { Accept: "application/json", ...extra };
  if (!isBrowser()) headers["User-Agent"] = UA;
  return headers;
}

/**
 * @param {string} url
 * @param {{ deadline: number, headers?: Record<string,string> }} opts
 */
// GAM patch: options.signal (AbortController) support, keyed by the shared deadline value.
const SIGNALS = new Map();
async function fetchJson(url, opts) {
  const remaining = opts.deadline - Date.now();
  if (remaining <= 0) {
    throw new LookupError("network", "Lookup timed out");
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), remaining);
  const outer = SIGNALS.get(opts.deadline);
  if (outer) {
    if (outer.aborted) ctrl.abort();
    else outer.addEventListener("abort", () => ctrl.abort(), { once: true });
  }
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: opts.headers || baseHeaders(),
      signal: ctrl.signal,
    });
    const text = await res.text();
    let body = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }
    return { ok: res.ok, status: res.status, body };
  } catch (err) {
    if (err instanceof LookupError) throw err;
    const aborted = err && (err.name === "AbortError" || err.code === 20);
    throw new LookupError(
      "network",
      aborted ? "Lookup timed out" : err?.message || "Network error",
      { cause: err },
    );
  } finally {
    clearTimeout(timer);
  }
}

function recordFromAdsbdb(aircraft) {
  const rec = emptyRecord();
  rec.registration = aircraft.registration || null;
  rec.icaoType = aircraft.icao_type || null;
  rec.type = aircraft.icao_type || aircraft.type || null;
  rec.model = aircraft.type || null;
  rec.manufacturer = aircraft.manufacturer || null;
  rec.operator = aircraft.registered_owner || null;
  rec.owner = aircraft.registered_owner || null;
  rec.hex = aircraft.mode_s ? String(aircraft.mode_s).toUpperCase() : null;
  rec.photoUrl = aircraft.url_photo || aircraft.url_photo_thumbnail || null;
  if (rec.photoUrl && /airport-data\.com/i.test(rec.photoUrl)) {
    rec.photoCredit = "Photo: airport-data.com, via adsbdb";
  } else if (rec.photoUrl) {
    rec.photoCredit = "Photo via adsbdb";
  }
  rec.source = "adsbdb";
  return rec;
}

function recordFromHexdb(row) {
  const rec = emptyRecord();
  rec.registration = row.registration || row.Registration || null;
  rec.icaoType = row.icao_type_code || row.ICAOTypeCode || null;
  rec.type = rec.icaoType || row.type || row.Type || null;
  rec.model = row.type || row.Type || null;
  rec.manufacturer = row.manufacturer || row.Manufacturer || null;
  rec.operator = row.registered_owner || row.RegisteredOwners || null;
  rec.owner = rec.operator;
  rec.hex = (row.hex || row.ModeS || "").toUpperCase() || null;
  const images = row.images;
  rec.photoUrl = (images && (images.full || images.thumbnail)) || null;
  if (rec.photoUrl) rec.photoCredit = "Photo: hexdb.io";
  rec.source = "hexdb";
  return rec;
}

const GENERIC_TYPE = /^(aircraft|airplane|aeroplane|airliner|fixed.wing.aircraft|instance of)$/i;

function isGenericType(value) {
  return !value || GENERIC_TYPE.test(String(value).trim());
}

function mergeRecords(primary, secondary) {
  if (!primary) return secondary;
  if (!secondary) return primary;
  const out = { ...primary };
  for (const key of Object.keys(out)) {
    if (key === "source" || key === "wikidataId") continue;
    if (out[key] == null && secondary[key] != null) out[key] = secondary[key];
  }
  // Wikidata P31 is often just "aircraft"; prefer the live type/model when richer.
  for (const key of ["type", "model", "icaoType"]) {
    if (isGenericType(out[key]) && secondary[key] && !isGenericType(secondary[key])) {
      out[key] = secondary[key];
    }
  }
  if (primary.source && secondary.source && primary.source !== secondary.source) {
    out.source = `${primary.source}+${secondary.source}`;
  }
  return out;
}

async function fetchAdsbdb(regOrHex, deadline) {
  const { ok, status, body } = await fetchJson(
    ADSBDB + encodeURIComponent(regOrHex),
    { deadline },
  );
  if (status === 404 || (body && body.response === "unknown aircraft")) return null;
  if (!ok) {
    throw new LookupError("network", `adsbdb HTTP ${status}`);
  }
  const aircraft = body?.response?.aircraft;
  return aircraft ? recordFromAdsbdb(aircraft) : null;
}

async function fetchHexdbByReg(reg, deadline) {
  const { ok, status, body } = await fetchJson(HEXDB_REG + encodeURIComponent(reg), {
    deadline,
  });
  if (!ok && status !== 404) throw new LookupError("network", `hexdb HTTP ${status}`);
  const results = body?.results;
  if (!Array.isArray(results) || results.length === 0) return [];
  return results.map(recordFromHexdb);
}

async function fetchHexdbByHex(hex, deadline) {
  const { ok, status, body } = await fetchJson(HEXDB_HEX + encodeURIComponent(hex), {
    deadline,
  });
  if (status === 404) return null;
  if (!ok) throw new LookupError("network", `hexdb HTTP ${status}`);
  if (!body || body.error) return null;
  return recordFromHexdb(body);
}

async function firstSuccessful(tasks) {
  const errors = [];
  for (const task of tasks) {
    try {
      const value = await task();
      if (value) return { value, errors };
    } catch (err) {
      errors.push(err);
    }
  }
  return { value: null, errors };
}

/**
 * Look up one or more airframes by registration (or 6-char ICAO hex).
 * @param {string} reg
 * @param {{ timeoutMs?: number, deadline?: number }} [options]
 * @returns {Promise<object[]>}
 */
export async function lookupAircraft(reg, options = {}) {
  const deadline = options.deadline ?? Date.now() + (options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const candidates = registrationCandidates(reg);
  if (!candidates.length) {
    throw new LookupError("invalid", "No registration was provided");
  }

  const isHex = /^[0-9A-F]{6}$/.test(candidates[0]) && /[A-F]/.test(candidates[0]);
  const networkErrors = [];

  if (isHex) {
    const { value, errors } = await firstSuccessful([
      () => fetchAdsbdb(candidates[0], deadline),
      () => fetchHexdbByHex(candidates[0], deadline),
    ]);
    networkErrors.push(...errors);
    if (value) return [value];
  }

  for (const candidate of candidates) {
    // Run adsbdb and hexdb in parallel; merge so a missing photo on one
    // source can be filled from the other (e.g. D-AIBL).
    const settled = await Promise.allSettled([
      fetchAdsbdb(candidate, deadline),
      fetchHexdbByReg(candidate, deadline),
    ]);
    let adsb = null;
    let hexRows = [];
    for (let i = 0; i < settled.length; i++) {
      const result = settled[i];
      if (result.status === "fulfilled") {
        if (i === 0) adsb = result.value;
        else hexRows = result.value || [];
      } else {
        networkErrors.push(result.reason);
      }
    }
    if (adsb || hexRows.length) {
      if (adsb && hexRows.length) {
        return [mergeRecords(adsb, hexRows[0]), ...hexRows.slice(1)];
      }
      if (adsb) return [adsb];
      return hexRows;
    }
  }

  if (networkErrors.length && networkErrors.length >= 1 && !candidates.length) {
    throw networkErrors[0];
  }
  // If every source failed with a network error and we got no record, surface it.
  if (networkErrors.length && networkErrors.every((e) => e instanceof LookupError && e.code === "network")) {
    // Only throw if we never got a 404-style empty; we already got empties + maybe errors.
    // If *all* attempts threw, rethrow the first network error.
    // If some returned empty and some threw, prefer not_found only when at least one source answered.
  }
  const onlyNetwork = networkErrors.length > 0;
  const anyAnswered = networkErrors.length < (isHex ? 2 : candidates.length * 2);
  // If nothing answered successfully (all threw), it's a network error.
  if (onlyNetwork && !anyAnswered) {
    const first = networkErrors.find((e) => e instanceof LookupError) || networkErrors[0];
    if (first instanceof LookupError) throw first;
    throw new LookupError("network", first?.message || "Network error", { cause: first });
  }
  throw new LookupError("not_found", `No aircraft found for registration ${candidates[0]}`);
}

function sparqlEscape(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function bindText(binding, key) {
  return binding?.[key]?.value ?? null;
}

function recordFromWikidata(binding, queriedMsn) {
  const rec = emptyRecord();
  rec.registration = bindText(binding, "reg");
  rec.msn = bindText(binding, "msn") || queriedMsn || null;
  rec.manufacturer = bindText(binding, "manufacturerLabel");
  rec.operator = bindText(binding, "operatorLabel");
  rec.owner = bindText(binding, "ownerLabel") || rec.operator;
  const label = bindText(binding, "itemLabel");
  const model = bindText(binding, "modelLabel");
  const useful = (v) => v && !/^Q\d+$/.test(v) && !GENERIC_TYPE.test(v.trim());
  rec.model = useful(model) ? model : useful(label) ? label : null;
  rec.type = rec.model;
  rec.source = "wikidata";
  rec.wikidataId = bindText(binding, "item");
  return rec;
}

function msnMatches(value, want) {
  if (!value || !want) return false;
  const a = String(value).toUpperCase();
  const b = String(want).toUpperCase();
  if (a === b) return true;
  if (a.startsWith(b + "/") || a.startsWith(b + "-")) return true;
  const strip = (s) => s.replace(/^0+/, "") || "0";
  return strip(a) === strip(b);
}

function manufacturerMatches(record, hint) {
  if (!hint) return true;
  const h = String(hint).trim().toLowerCase();
  if (!h) return true;
  const hay = [record.manufacturer, record.model, record.type, record.icaoType]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(h);
}

async function fetchWikidataByMsn(msn, deadline) {
  const escaped = sparqlEscape(msn);
  // Require an aircraft registration (P426) so serials of trains, etc. drop out.
  // Also accept a leading-zero / "1234/11" style match in FILTER.
  const query = `
SELECT ?item ?itemLabel ?reg ?msn ?manufacturerLabel ?operatorLabel ?ownerLabel ?modelLabel WHERE {
  ?item wdt:P2598 ?msn ;
        wdt:P426 ?reg .
  FILTER(
    LCASE(STR(?msn)) = LCASE("${escaped}")
    || STRSTARTS(LCASE(STR(?msn)), LCASE("${escaped}/"))
    || STRSTARTS(LCASE(STR(?msn)), LCASE("${escaped}-"))
  )
  OPTIONAL { ?item wdt:P176 ?manufacturer }
  OPTIONAL { ?item wdt:P137 ?operator }
  OPTIONAL { ?item wdt:P127 ?owner }
  OPTIONAL { ?item wdt:P31 ?model }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en" }
}
LIMIT 20`.trim();

  const url = `${WIKIDATA_SPARQL}?query=${encodeURIComponent(query)}`;
  const { ok, status, body } = await fetchJson(url, {
    deadline,
    headers: baseHeaders({ Accept: "application/sparql-results+json" }),
  });
  if (!ok) throw new LookupError("network", `Wikidata HTTP ${status}`);
  const bindings = body?.results?.bindings;
  if (!Array.isArray(bindings) || bindings.length === 0) return [];

  const seen = new Set();
  const rows = [];
  for (const binding of bindings) {
    const rec = recordFromWikidata(binding, msn);
    const key = `${rec.wikidataId || ""}|${rec.registration || ""}|${rec.msn || ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push(rec);
  }
  return rows;
}

/**
 * Live sources do not expose an MSN search. When enriching a Wikidata hit by
 * registration, only copy hex/photo (and fill blank fields). If the live
 * record is clearly a different airframe (reused tail), keep Wikidata identity.
 */
function looksLikeSameAirframe(base, live) {
  if (!base || !live) return false;
  const tokens = (s) =>
    String(s || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !["AIRCRAFT", "COMMERCIAL", "THE"].includes(w));
  const a = new Set([...tokens(base.manufacturer), ...tokens(base.model), ...tokens(base.type)]);
  const b = [...tokens(live.manufacturer), ...tokens(live.model), ...tokens(live.type), ...tokens(live.icaoType)];
  if (a.size === 0) return true; // nothing to contradict
  return b.some((t) => a.has(t));
}

async function enrichWithLive(record, deadline) {
  if (!record.registration) return record;
  try {
    const lives = await lookupAircraft(record.registration, { deadline });
    const live = lives[0];
    if (!live) return record;
    if (looksLikeSameAirframe(record, live)) {
      const merged = mergeRecords(record, live);
      // Prefer the MSN we searched with; live APIs usually have none.
      merged.msn = record.msn || live.msn;
      merged.source = `${record.source}+${live.source}`;
      return merged;
    }
    // Reused registration: keep the MSN identity, do not attach the live aircraft's photo/hex.
    return record;
  } catch (err) {
    if (err instanceof LookupError && err.code === "not_found") return record;
    if (err instanceof LookupError && err.code === "network") return record;
    throw err;
  }
}

function recordsFromIndex(index, msn, manufacturerHint) {
  if (!index || typeof index !== "object") return [];
  const keys = Object.keys(index);
  const want = String(msn).toUpperCase();
  const rows = [];
  for (const key of keys) {
    if (!msnMatches(key, want) && !msnMatches(want, key)) continue;
    const list = Array.isArray(index[key]) ? index[key] : [index[key]];
    for (const item of list) {
      const rec = emptyRecord();
      Object.assign(rec, {
        registration: item.registration ?? null,
        type: item.type ?? item.icaoType ?? null,
        icaoType: item.icaoType ?? item.typecode ?? null,
        manufacturer: item.manufacturer ?? null,
        model: item.model ?? item.type ?? null,
        operator: item.operator ?? null,
        owner: item.owner ?? item.operator ?? null,
        hex: item.hex ? String(item.hex).toUpperCase() : null,
        msn: item.msn ?? key,
        photoUrl: item.photoUrl ?? null,
        photoCredit: item.photoCredit ?? null,
        source: item.source || "opensky-index",
      });
      if (manufacturerMatches(rec, manufacturerHint)) rows.push(rec);
    }
  }
  return rows;
}

/**
 * Look up airframes by manufacturer serial number.
 * An MSN is not unique across manufacturers; pass { manufacturer } when known.
 * @param {string} msn
 * @param {{ manufacturer?: string, timeoutMs?: number, deadline?: number, msnIndex?: object, msnIndexUrl?: string, enrich?: boolean }} [options]
 * @returns {Promise<object[]>}
 */
export async function lookupByMsn(msn, options = {}) {
  const deadline = options.deadline ?? Date.now() + (options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const want = normalizeMsn(msn);
  if (!want) throw new LookupError("invalid", "No MSN was provided");
  const hint = options.manufacturer;

  let index = options.msnIndex || null;
  if (!index && options.msnIndexUrl) {
    const { ok, status, body } = await fetchJson(options.msnIndexUrl, { deadline });
    if (!ok) throw new LookupError("network", `MSN index HTTP ${status}`);
    index = body;
  }

  const fromIndex = recordsFromIndex(index, want, hint);
  let fromWiki = [];
  let wikiError = null;
  try {
    fromWiki = await fetchWikidataByMsn(want, deadline);
    if (hint) fromWiki = fromWiki.filter((r) => manufacturerMatches(r, hint));
  } catch (err) {
    wikiError = err;
    if (!fromIndex.length) throw err;
  }

  const merged = [];
  const seen = new Set();
  const add = (rec) => {
    const key = `${(rec.registration || "").toUpperCase()}|${(rec.msn || "").toUpperCase()}|${(rec.hex || "").toUpperCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    merged.push(rec);
  };
  fromIndex.forEach(add);
  fromWiki.forEach(add);

  if (!merged.length) {
    if (wikiError) throw wikiError;
    throw new LookupError("not_found", `No aircraft found for MSN ${want}`);
  }

  if (options.enrich === false) return merged;

  const enriched = [];
  for (const rec of merged) {
    if (Date.now() >= deadline) {
      enriched.push(rec);
      continue;
    }
    enriched.push(await enrichWithLive(rec, deadline));
  }
  return enriched;
}

/**
 * One search field: auto-detects registration vs MSN, tries that lookup first,
 * and falls back to the other. Returns an array of matches.
 *
 * @param {string} query
 * @param {{ manufacturer?: string, timeoutMs?: number, msnIndex?: object, msnIndexUrl?: string, enrich?: boolean }} [options]
 * @returns {Promise<object[]>}
 */
export async function lookup(query, options = {}) {
  const kind = detectQueryType(query);
  if (kind === "empty") {
    throw new LookupError("invalid", "Enter an aircraft registration or MSN");
  }
  let deadline = Date.now() + (options.timeoutMs ?? DEFAULT_TIMEOUT_MS) + Math.random() * 0.001;
  if (options.signal) SIGNALS.set(deadline, options.signal);
  try {
    return await lookupInner(query, kind, options, deadline);
  } finally {
    SIGNALS.delete(deadline);
  }
}

async function lookupInner(query, kind, options, deadline) {
  const tryReg = async () => lookupAircraft(query, { ...options, deadline });
  const tryMsn = async () => lookupByMsn(query, { ...options, deadline });

  const first = kind === "registration" ? tryReg : tryMsn;
  const second = kind === "registration" ? tryMsn : tryReg;

  try {
    return await first();
  } catch (err) {
    if (!(err instanceof LookupError) || err.code === "invalid") throw err;
    try {
      return await second();
    } catch (err2) {
      if (err2 instanceof LookupError && err2.code === "not_found" && err.code === "not_found") {
        throw new LookupError(
          "not_found",
          `No aircraft found for ${kind === "registration" ? "registration" : "MSN"} ${normalizeQuery(query)}`,
        );
      }
      // Prefer a not_found from the detected mode over a later network error
      // only when the fallback also found nothing; otherwise surface network.
      if (err2 instanceof LookupError && err2.code === "network" && err.code === "not_found") {
        throw err; // detected mode answered "none", fallback could not be reached
      }
      if (err.code === "network" && err2 instanceof LookupError) throw err2;
      throw err2;
    }
  }
}

export const SOURCES = {
  adsbdb: {
    name: "adsbdb",
    registration: true,
    msn: false,
    cors: true,
    docs: "https://www.adsbdb.com/",
  },
  hexdb: {
    name: "hexdb",
    registration: true,
    msn: false,
    cors: true,
    docs: "https://hexdb.io/",
  },
  wikidata: {
    name: "wikidata",
    registration: false,
    msn: true,
    cors: true,
    docs: "https://query.wikidata.org/",
  },
};
