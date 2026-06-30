# Eightfold Candidate Data Transformer

Multi-source candidate data transformer built for the Eightfold Engineering Intern
(Jul-Dec 2026) assignment. Ingests candidate data from multiple structured and
unstructured sources, normalizes and merges it into one canonical profile per
candidate, and projects it into a schema-valid JSON output shape that can be
reconfigured at runtime without touching code.

## Pipeline

```
detect source type -> extract raw fields -> normalize (phone/date/skills/country)
  -> merge across sources (trust-ranked conflict resolution + provenance + confidence)
  -> project to requested output shape (default or custom config)
  -> validate against schema -> emit JSON
```

## Sources implemented

| Source | Type | File |
|---|---|---|
| ATS CSV export | structured | `data/samples/ats_export.csv` |
| ATS JSON export | structured | `data/samples/ats_export.json` |
| LinkedIn-style profile export | unstructured | `data/samples/linkedin_export.json` |
| GitHub-style profile export | unstructured | `data/samples/github_export.json` |
| Recruiter call notes (free text) | unstructured | `data/samples/recruiter_notes.txt` |

## How to run

```bash
npm install     # no external deps currently, but keeps this future-proof
npm test        # runs the unit + edge-case tests
npm start       # runs pipeline on sample data with the default schema
npm run start:custom   # runs pipeline with a custom output config
```

Or directly:

```bash
node src/index.js --dir data/samples
node src/index.js --dir data/samples --config config/custom_example.json
```

## The configurable output (the "twist")

`config/custom_example.json` shows the four required capabilities:
- **field selection** - only the fields listed in `fields` appear in output
- **renaming/remapping** - e.g. `"path": "primary_email", "from": "emails[0]"`
- **per-field normalization** - `"normalize": "E164" | "canonical" | "date_yyyymm" | "iso_country"`
- **missing-value policy** - `on_missing: "null" | "omit" | "error"`, set globally per config
- **provenance/confidence toggles** - `include_provenance: false` and `include_confidence: false` drop the
  `provenance` and `overall_confidence` fields from the output entirely, regardless of whether they're listed
  in `fields` (see the custom config example, which turns provenance off but keeps confidence on)

The canonical internal record (`src/lib/merge.js`) is always built the same way
regardless of config - only the projection layer (`src/lib/project.js`) changes shape.
This keeps the merge/normalize logic config-independent, per the assignment's
"clean separation" requirement.

### Output shape (matches the required schema exactly)

`candidate_id, full_name, emails[], phones[], location{city,region,country}, links{linkedin,github,portfolio,other[]}, headline, years_experience, skills[{name,confidence,sources}], experience[], education[], provenance[{field,source,method}], overall_confidence`

`provenance` is a flat array of `{field, source, method}` - `method` describes *how* the value was
picked (`trust_rank` when multiple sources had it and one won by trust score, `single_source` when only
one source had it, `union`/`union_canonicalized` for merged list fields like skills/experience). Confidence
itself only ever appears as `overall_confidence` at the top level, not per-field, per the spec.

## Conflict resolution & confidence

Each source has a fixed trust score (`src/lib/sourceTrust.js`) - e.g. ATS data is
trusted over recruiter notes, since it's typically verified during hiring. For
each field, the value from the highest-trust source wins; confidence is the
winning source's trust score scaled to 0-1, nudged up slightly per corroborating
source. `overall_confidence` is the average confidence across populated fields.

## Edge cases handled

1. **Missing source file / unreadable file** - skipped with a warning, pipeline keeps running (no crash).
2. **Garbage/unparseable phone or date values** - normalizer returns `null` instead of throwing.
3. **Conflicting values across sources** - resolved via source-trust ranking (see above).
4. **Candidate identified by name only (no email in that source)** - falls back to a
   name-based match key. **Known limitation:** if one source has an email and another
   doesn't, the same person can end up split into two candidate records (visible in
   the sample output for "Rohan Pillai" and "Sanjay Mestha" — entries from the
   recruiter-notes/LinkedIn sources that lack an email don't merge with the
   email-keyed ATS record). A production version would need fuzzy name+company
   matching or a dedicated identity-resolution step to fix this properly.
5. **`on_missing` policies** - tested for `null`, `omit`, and `error` in `tests/pipeline.test.js`.

## What was deliberately descoped (time-boxed)

- `years_experience` is left `null` - computing it accurately needs reasoning over
  overlapping employment date ranges across sources, which felt like a rabbit hole
  for the time available.
- GitHub profile parsing isn't implemented as a separate adapter (LinkedIn-style
  unstructured source covers the same "unstructured" requirement); GitHub repo
  links are passed through as a generic `link` to keep scope tight.
- Identity resolution is intentionally simple (email-or-name match key) — see
  edge case 4 above. Fuzzy matching (Levenshtein on name + company) is the
  natural next step.
- CLI is plain Node with no external CSV/arg-parsing libraries, since the brief
  marks the I/O surface as lower priority.

## Tests

`tests/pipeline.test.js` covers normalizer correctness, a multi-source conflict
resolution case, a missing-field-doesn't-crash case, and all three `on_missing`
policies. Run with `npm test`.
