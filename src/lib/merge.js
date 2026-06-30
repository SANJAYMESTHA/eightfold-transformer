const { trustOf } = require("./sourceTrust");
const { normalizePhoneE164, normalizeDateYYYYMM, parseLocation } = require("./normalize");
const { canonicalizeSkill } = require("./skills");

function normalizeEmail(e) {
  return e ? String(e).trim().toLowerCase() : null;
}
function normalizeNameKey(n) {
  return n ? String(n).trim().toLowerCase().replace(/\s+/g, " ") : null;
}

/**
 * Match key strategy: prefer email (most reliable unique key across sources).
 * Fall back to normalized full name if no email is present anywhere for that record.
 * This is the single biggest "judgment call" in the pipeline - documented in the design doc.
 */
function matchKeyFor(raw) {
  const email = normalizeEmail(raw.email);
  if (email) return `email:${email}`;
  const name = normalizeNameKey(raw.full_name);
  return name ? `name:${name}` : null;
}

function groupBySource(rawRecords) {
  const groups = new Map();
  for (const rec of rawRecords) {
    const key = matchKeyFor(rec.raw);
    if (!key) continue; // can't identify candidate - drop with no crash
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(rec);
  }
  return groups;
}

/**
 * Pick a winning value for one field across multiple source records.
 * Winner = highest source trust; ties broken by "most recently listed" (last wins).
 * Returns { value, source, confidence } or null if no source has it.
 */
function pickField(records, getter) {
  let best = null;
  for (const rec of records) {
    const value = getter(rec.raw);
    if (value === null || value === undefined || value === "") continue;
    const trust = trustOf(rec.source);
    if (!best || trust >= best.trust) {
      best = { value, source: rec.source, trust };
    }
  }
  if (!best) return null;
  // crude confidence model: base trust score scaled to 0-1, +5% per corroborating source
  const corroborations = records.filter((r) => {
    const v = getter(r.raw);
    return v !== null && v !== undefined && v !== "";
  }).length;
  const confidence = Math.min(1, best.trust / 100 + (corroborations - 1) * 0.05);
  return { value: best.value, source: best.source, confidence: Math.round(confidence * 100) / 100 };
}

function mergeSkills(records) {
  const bySkill = new Map(); // canonical name -> { sources: Set, count }
  for (const rec of records) {
    const skills = rec.raw.skills || [];
    for (const raw of skills) {
      const canon = canonicalizeSkill(raw);
      if (!canon) continue;
      if (!bySkill.has(canon)) bySkill.set(canon, new Set());
      bySkill.get(canon).add(rec.source);
    }
  }
  return [...bySkill.entries()].map(([name, sources]) => ({
    name,
    confidence: Math.min(1, 0.5 + sources.size * 0.15),
    sources: [...sources],
  }));
}

function mergeLinks(records) {
  const links = { linkedin: null, github: null, portfolio: null, other: [] };
  for (const rec of records) {
    const url = rec.raw.link;
    if (!url) continue;
    if (rec.source === "linkedin") links.linkedin = links.linkedin || url;
    else if (rec.source === "github") links.github = links.github || url;
    else if (rec.source === "portfolio") links.portfolio = links.portfolio || url;
    else if (!links.other.includes(url)) links.other.push(url);
  }
  return links;
}

function buildCanonicalRecord(matchKey, records) {
  const fullName = pickField(records, (r) => r.full_name);
  const email = pickField(records, (r) => normalizeEmail(r.email));
  const phoneRaw = pickField(records, (r) => r.phone);
  const headline = pickField(records, (r) => r.headline);
  const locationRaw = pickField(records, (r) => r.location_text);

  const phone = phoneRaw ? { ...phoneRaw, value: normalizePhoneE164(phoneRaw.value) } : null;
  const location = locationRaw ? parseLocation(locationRaw.value) : null;

  const experience = [];
  const education = [];
  for (const rec of records) {
    for (const e of rec.raw.experience || []) {
      experience.push({
        company: e.company,
        title: e.title,
        start: normalizeDateYYYYMM(e.start),
        end: normalizeDateYYYYMM(e.end),
        source: rec.source,
      });
    }
    for (const e of rec.raw.education || []) {
      education.push({
        institution: e.institution,
        degree: e.degree,
        start: normalizeDateYYYYMM(e.start),
        end: normalizeDateYYYYMM(e.end),
        source: rec.source,
      });
    }
  }

  const links = mergeLinks(records);
  const skills = mergeSkills(records);

  const overallConfidence = computeOverallConfidence({ fullName, email, phone, headline, locationRaw });

  // provenance: array of { field, source, method } per the required schema shape.
  // "method" describes HOW the value was decided, not a confidence score -
  // confidence lives only in overall_confidence at the top level.
  const provenance = [];
  const addProvenance = (field, picked, sourceCount) => {
    if (!picked) return;
    provenance.push({
      field,
      source: picked.source,
      method: sourceCount > 1 ? "trust_rank" : "single_source",
    });
  };
  const countSourcesWith = (getter) =>
    records.filter((r) => {
      const v = getter(r.raw);
      return v !== null && v !== undefined && v !== "";
    }).length;

  addProvenance("full_name", fullName, countSourcesWith((r) => r.full_name));
  addProvenance("emails", email, countSourcesWith((r) => normalizeEmail(r.email)));
  addProvenance("phones", phoneRaw, countSourcesWith((r) => r.phone));
  addProvenance("headline", headline, countSourcesWith((r) => r.headline));
  addProvenance("location", locationRaw, countSourcesWith((r) => r.location_text));
  if (skills.length) {
    provenance.push({
      field: "skills",
      source: [...new Set(skills.flatMap((s) => s.sources))].join(","),
      method: "union_canonicalized",
    });
  }
  if (experience.length) {
    provenance.push({ field: "experience", source: [...new Set(experience.map((e) => e.source))].join(","), method: "union" });
  }
  if (education.length) {
    provenance.push({ field: "education", source: [...new Set(education.map((e) => e.source))].join(","), method: "union" });
  }

  return {
    candidate_id: matchKey,
    full_name: fullName ? fullName.value : null,
    emails: email ? [email.value] : [],
    phones: phone && phone.value ? [phone.value] : [],
    location: location
      ? { city: location.city, region: location.region, country: location.country }
      : { city: null, region: null, country: null },
    links,
    headline: headline ? headline.value : null,
    years_experience: null, // left null deliberately - see README "descoped" section
    skills,
    experience,
    education,
    provenance,
    overall_confidence: overallConfidence,
    _sources: [...new Set(records.map((r) => r.source))],
  };
}

function computeOverallConfidence(fields) {
  const present = Object.values(fields).filter(Boolean);
  if (present.length === 0) return 0;
  const avg = present.reduce((sum, f) => sum + f.confidence, 0) / present.length;
  return Math.round(avg * 100) / 100;
}

function mergeAll(rawRecords) {
  const groups = groupBySource(rawRecords);
  const canonicalRecords = [];
  for (const [key, records] of groups.entries()) {
    canonicalRecords.push(buildCanonicalRecord(key, records));
  }
  return canonicalRecords;
}

module.exports = { mergeAll, matchKeyFor };
