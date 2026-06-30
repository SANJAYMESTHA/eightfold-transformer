const assert = require("assert");
const { mergeAll } = require("../src/lib/merge");
const { normalizePhoneE164, normalizeDateYYYYMM } = require("../src/lib/normalize");
const { projectRecord } = require("../src/lib/project");
const defaultSchema = require("../config/default.schema");

function test(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

test("normalizePhoneE164 handles plain 10-digit Indian number", () => {
  assert.strictEqual(normalizePhoneE164("9876543210"), "+919876543210");
});

test("normalizePhoneE164 returns null for garbage input", () => {
  assert.strictEqual(normalizePhoneE164("not-a-phone"), null);
});

test("normalizeDateYYYYMM handles 'June 2025' style text", () => {
  assert.strictEqual(normalizeDateYYYYMM("June 2025"), "2025-06");
});

test("normalizeDateYYYYMM returns null on unparseable date (does not crash)", () => {
  assert.strictEqual(normalizeDateYYYYMM("whenever"), null);
});

test("EDGE CASE: merge resolves conflicting trust sources, picks higher-trust source", () => {
  const raw = [
    { source: "recruiter_notes", sourceType: "unstructured", raw: { full_name: "Test User", email: "t@example.com", headline: "Wrong title from notes" } },
    { source: "ats_json", sourceType: "structured", raw: { full_name: "Test User", email: "t@example.com", headline: "Correct title from ATS" } },
  ];
  const merged = mergeAll(raw);
  assert.strictEqual(merged.length, 1);
  assert.strictEqual(merged[0].headline, "Correct title from ATS");
});

test("links field is shaped as {linkedin, github, portfolio, other[]} per the required schema", () => {
  const raw = [
    { source: "linkedin", sourceType: "unstructured", raw: { full_name: "Link Test", email: "link@example.com", link: "https://linkedin.com/in/linktest" } },
    { source: "github", sourceType: "unstructured", raw: { full_name: "Link Test", email: "link@example.com", link: "https://github.com/linktest" } },
  ];
  const merged = mergeAll(raw);
  assert.deepStrictEqual(merged[0].links, {
    linkedin: "https://linkedin.com/in/linktest",
    github: "https://github.com/linktest",
    portfolio: null,
    other: [],
  });
});

test("provenance field is an array of {field, source, method} per the required schema", () => {
  const raw = [{ source: "ats_json", sourceType: "structured", raw: { full_name: "Prov Test", email: "prov@example.com" } }];
  const merged = mergeAll(raw);
  assert.ok(Array.isArray(merged[0].provenance));
  const fullNameProv = merged[0].provenance.find((p) => p.field === "full_name");
  assert.deepStrictEqual(fullNameProv, { field: "full_name", source: "ats_json", method: "single_source" });
});

test("EDGE CASE: include_provenance=false drops the provenance field from projected output", () => {
  const record = { full_name: "Someone", candidate_id: "x", emails: [], provenance: [{ field: "full_name", source: "ats_json", method: "single_source" }], overall_confidence: 0.5 };
  const config = { ...defaultSchema, include_provenance: false };
  const result = projectRecord(record, config);
  assert.ok(result.ok);
  assert.strictEqual("provenance" in result.output, false);
});

test("EDGE CASE: missing/garbage source field does not crash, just produces null", () => {
  const raw = [{ source: "ats_json", sourceType: "structured", raw: { full_name: "No Email Person", email: null } }];
  const merged = mergeAll(raw);
  assert.strictEqual(merged.length, 1);
  assert.deepStrictEqual(merged[0].emails, []);
});

test("EDGE CASE: on_missing=omit drops missing field from projected output", () => {
  const record = { full_name: "Someone", emails: [], overall_confidence: 0.5, candidate_id: "x" };
  const config = { ...defaultSchema, on_missing: "omit", include_confidence: false };
  const result = projectRecord(record, config);
  assert.ok(result.ok);
  assert.strictEqual("headline" in result.output, false);
});

test("EDGE CASE: on_missing=error surfaces error for required missing field", () => {
  const record = { full_name: null, candidate_id: "x", overall_confidence: 0.5 };
  const config = { ...defaultSchema, on_missing: "error" };
  const result = projectRecord(record, config);
  assert.strictEqual(result.ok, false);
});
