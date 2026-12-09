# UK source integration — technical gate

## Official source selected

Primary source: Nomis UK Business Counts — Local Units by Industry and Employment Size Band (dataset IDBRLU), supplied by the Office for National Statistics (ONS) from the Inter-Departmental Business Register (IDBR).

- Dataset page: https://www.nomisweb.co.uk/datasets/idbrlu
- ONS statistical publication: https://www.ons.gov.uk/businessindustryandtrade/business/activitysizeandlocation/datasets/ukbusinessactivitysizeandlocation
- Nomis API structural endpoint: https://www.nomisweb.co.uk/api/v01/dataset/IDBRLU.overview.json?select=DatasetInfo,Dimensions,DateMetadata,Coverage,Contact
- Reference period: March snapshot; latest published edition must be read from API metadata at ingestion time.
- Unit: **local units (sites/workplaces)**, not enterprises. Do not label local-unit counts as counts of distinct companies.
- Industry: UK SIC 2007, detailed classifications; do not relabel SIC codes as NAICS.
- Geography: dataset supports multiple UK geographies. The ingestion must explicitly select a single supported geography level (recommended first release: local authority districts) and preserve official GSS codes.

## Why this is not a direct CBP equivalent

US County Business Patterns and UK Business Counts differ in administrative coverage, statistical unit, classification and geography. The UK output must carry its own source, reference year, unit, SIC classification and geography metadata. Do not combine UK and US counts into a single cross-country total or ranking.

## Mapping gate

The current US index uses curated NAICS segments. A UK release needs a separately reviewed segments-uk.json mapping from the product's intended business categories to SIC 2007 codes.

- No automatic NAICS-to-SIC conversion.
- Every mapping must list exact SIC codes, a rationale, and review status.
- Reject overlapping SIC assignments unless explicitly justified and tested.
- Keep unmapped SIC categories out of indexable pages; record coverage in the audit manifest.
- Do not use broad SIC sections as a substitute for specific category mappings.

## Required normalized data contract (proposed; not yet implemented)

data-uk/ must contain:

- meta.json: source, dataset ID, release/reference year, reference date, geography level, unit, SIC version, generation timestamp, minimum publication threshold, segment mapping version, row counts and source checksum.
- authorities.json: official geography code, slug, display name, nation code and geography type.
- stats/{nation}.json: local-authority slug -> segment slug -> { localUnits, employmentSizeBands? }.
- manifest.json: source URL, downloaded bytes, SHA-256, dimensions/codes queried, records received/accepted/rejected, duplicate keys and aggregate totals.

The loader, routes and sitemap generator must all consume the same normalized contract. No sitemap URL may be emitted before the corresponding route returns a real page.

## API acquisition constraints

Nomis documents a 25,000-cell limit for anonymous downloads across multiple formats, including CSV/TSV, JSON-stat, SDMX and spreadsheet outputs. The limit is not specific to CSV/TSV. The production extractor must:

- Discover dimension identifiers, codelists and selectable values from the dataset overview/structure; do not assume dimension names such as `GEOGRAPHY`, `INDUSTRY` or `TIME` until the returned structure confirms them.
- Request `Dimensions` whenever the overview selects `Codes` or `DimensionMetadata`; the API documents these dependencies.
- Select only required output columns and use explicit dimension selections. Never leave a high-cardinality dimension unrestricted: Nomis may return all available values for unspecified dimensions unless `setallwherenotspecified=false` is used.
- Partition data requests so each anonymous response remains below 25,000 data cells. Calculate the expected cell count from the selected dimension cardinalities before issuing a request; do not treat a row limit as a cell limit.
- Use the API's returned geography GSS code/name fields where available rather than maintaining an unverified geography-name lookup.
- Record the exact query parameters, selected codes, response format, response byte count and SHA-256 for every partition. Reconcile partition keys for duplicates and omissions before aggregating.
- Treat HTTP 500/API error payloads, truncated responses, unexpected dimensions and missing metadata as hard failures; never accept an error document as a data file.
- Keep any Nomis UID/signature out of source control and logs. Anonymous access is preferred for the initial bounded discovery; a credential is not a prerequisite for the design.

The documented overview fields include `Dimensions`, `Codes`, `DimensionMetadata`, `DateMetadata`, `DatasetMetadata`, `Coverage`, `Units` and `ContentTypes`. `Codes` requires `Dimensions`; `DimensionMetadata` also requires dimensions (or a specific dimension selection). For data downloads, the API supports explicit `select` columns and `setallwherenotspecified=false`. These are structural/API rules, not evidence that the production query has already been executed.

## Acceptance gates

1. Structural discovery succeeds and records the actual latest period and dimension/codelist identifiers.
2. Geography and industry codelists are validated against official names and codes.
3. The selected local-authority geography set is complete for the declared coverage (England, Wales, Scotland and Northern Ireland) with no duplicate GSS codes.
4. SIC mapping is reviewed and has zero unexplained overlaps.
5. Every returned record parses as a non-negative integer; duplicate composite keys are rejected.
6. Source totals reconcile with official published totals at matching geography, unit and period, allowing only documented rounding.
7. Route loader and all route-level pages are implemented and tested.
8. Sitemap count equals the exact set of route paths; every emitted URL resolves, canonicalizes to HTTPS and has no query or fragment.
9. GSC export separates country cohorts and records per-country counts and hashes.

## Current state

The read-only structural discovery command is implemented as npm run discover:uk. It does not ingest or publish data. UK normalized ingestion, SIC mapping, routes and sitemap inclusion remain **NOT IMPLEMENTED** until the metadata response has been inspected and the mapping is approved. This is intentional fail-closed behavior.

## Discovery execution evidence — 2026-12-09

- Run 1 (commit `cb9f18d`) stopped in the parser tests: a fixture containing a dimension name but no identifier was incorrectly accepted because the parser fell back from the identifier field to the name field.
- Fix: the parser now accepts only explicit `id`/`Id`/`identifier`/`Identifier` fields (or an identifier supplied by the enclosing dimensions map). The fixture test now rejects a name-only dimension.
- Run 2 (commit `fa5624d`): parser tests passed (3/3); the live request returned HTTP 200 with `text/html; charset=utf-8`, not JSON. The Nomis query was therefore not parsed and the discovery gate remains blocked.
- Run 3 (commit `9442475`): parser tests passed (3/3); the same endpoint again returned HTTP 200 with `text/html; charset=utf-8`. No dataset dimensions, codelists, period or coverage have been verified from a live response.
- The workflow now reports non-JSON responses with HTTP status and content type rather than throwing an opaque JSON parser exception.
- Do not infer that the Nomis dataset is unavailable or that the HTML is a specific WAF/challenge page without inspecting its body. Investigate the HTML response / an approved official API route before ingestion.

Current discovery gate: **BLOCKED_NOMIS_NON_JSON_RESPONSE**. No UK source data was downloaded, normalized, or published. No GSC submission or deployment occurred.

## Structural discovery fallback

The read-only discovery script first requests the Nomis-specific `IDBRLU.overview.json`. If the response is not JSON, it falls back to the official SDMX dataset definition endpoint `/api/v01/dataset/IDBRLU/def.sdmx.json`, documented by Nomis for retrieving an individual KeyFamily definition. The fallback must locate the exact `IDBRLU` KeyFamily and preserve its returned structure for inspection; it must not infer dimension identifiers or codelists. A successful SDMX response is only a structural-discovery input: the actual dimension/codelist semantics, reference period, geographic coverage and SIC mapping still require independent validation before ingestion.

- Run 4 (commit `a48321c`): parser tests passed (3/3). The documented SDMX JSON fallback endpoint also returned HTTP 200 with `text/html; charset=utf-8`; no KeyFamily JSON was available to inspect. Both official-format JSON requests are therefore blocked from this GitHub Actions execution context. This does not establish whether the dataset itself is unavailable.
- Run 4 artifact: `nomis-idbrlu-overview.zip`, artifact ID `16327432240`; the small artifact contains the failure diagnostic, not dataset metadata.
