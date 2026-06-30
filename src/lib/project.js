const { normalizePhoneE164, normalizeDateYYYYMM, countryToISO } = require("./normalize");
const { canonicalizeSkill } = require("./skills");

/**
 * Reads a value out of the canonical record by a dotted/bracket "from" path.
 * Supports simple paths like "full_name", "emails[0]", "skills[].name".
 */
function getByPath(record, path) {
  if (!path) return undefined;

  // skills[].name  -> map over an array field and pull a sub-property
  const arrayMapMatch = path.match(/^(\w+)\[\]\.(\w+)$/);
  if (arrayMapMatch) {
    const [, arrField, subField] = arrayMapMatch;
    const arr = record[arrField];
    if (!Array.isArray(arr)) return undefined;
    return arr.map((item) => item[subField]);
  }

  // field[0] -> index into array
  const indexMatch = path.match(/^(\w+)\[(\d+)\]$/);
  if (indexMatch) {
    const [, field, idx] = indexMatch;
    const arr = record[field];
    return Array.isArray(arr) ? arr[Number(idx)] : undefined;
  }

  // plain dotted path: location.city
  return path.split(".").reduce((acc, key) => (acc == null ? undefined : acc[key]), record);
}

function applyNormalization(value, normalizeKind) {
  if (value == null) return value;
  switch (normalizeKind) {
    case "E164":
      return Array.isArray(value)
        ? value.map((v) => normalizePhoneE164(v)).filter(Boolean)
        : normalizePhoneE164(value);
    case "date_yyyymm":
      return Array.isArray(value)
        ? value.map((v) => normalizeDateYYYYMM(v))
        : normalizeDateYYYYMM(value);
    case "canonical":
      return Array.isArray(value)
        ? value.map((v) => canonicalizeSkill(v)).filter(Boolean)
        : canonicalizeSkill(value);
    case "iso_country":
      return countryToISO(value);
    default:
      return value;
  }
}

function applyMissingPolicy(value, onMissing) {
  const isMissing = value === undefined || value === null;
  if (!isMissing) return { include: true, value };
  switch (onMissing) {
    case "omit":
      return { include: false };
    case "error":
      return { include: true, error: true };
    case "null":
    default:
      return { include: true, value: null };
  }
}

/**
 * Reshape one canonical record according to a runtime config.
 * config = {
 *   fields: [{ path, from, type, required, normalize }],
 *   include_confidence: bool,   // toggles the overall_confidence field on/off
 *   include_provenance: bool,   // toggles the provenance field on/off
 *   on_missing: "null" | "omit" | "error"
 * }
 */
function projectRecord(canonicalRecord, config) {
  const onMissing = config.on_missing || "null";
  const includeConfidence = config.include_confidence !== false; // default true
  const includeProvenance = config.include_provenance !== false; // default true

  const fields = config.fields.filter((f) => {
    if (f.path === "overall_confidence" && !includeConfidence) return false;
    if (f.path === "provenance" && !includeProvenance) return false;
    return true;
  });

  const output = {};
  const errors = [];

  for (const fieldDef of fields) {
    const sourcePath = fieldDef.from || fieldDef.path;
    let rawValue = getByPath(canonicalRecord, sourcePath);

    if (fieldDef.normalize) {
      rawValue = applyNormalization(rawValue, fieldDef.normalize);
    }

    const result = applyMissingPolicy(rawValue, onMissing);

    if (result.error) {
      errors.push(`Required field "${fieldDef.path}" is missing and on_missing=error`);
      continue;
    }
    if (!result.include) continue; // omit policy

    setByDottedPath(output, fieldDef.path, result.value);
  }

  if (errors.length) {
    return { ok: false, errors };
  }
  return { ok: true, output };
}

function setByDottedPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    cur[parts[i]] = cur[parts[i]] || {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

module.exports = { projectRecord, getByPath };
