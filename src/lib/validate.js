/**
 * Lightweight, dependency-free schema validator.
 * Checks: required fields present, basic type matches (string/number/array/object).
 * Good enough for the assignment scope; swap for ajv/zod in a real production system.
 */
function validate(record, schema) {
  const errors = [];

  function checkType(value, expectedType, fieldPath) {
    if (value === null || value === undefined) return; // null handling is on_missing's job
    switch (expectedType) {
      case "string":
        if (typeof value !== "string") errors.push(`${fieldPath}: expected string, got ${typeof value}`);
        break;
      case "number":
        if (typeof value !== "number") errors.push(`${fieldPath}: expected number, got ${typeof value}`);
        break;
      case "array":
        if (!Array.isArray(value)) errors.push(`${fieldPath}: expected array, got ${typeof value}`);
        break;
      case "object":
        if (typeof value !== "object" || Array.isArray(value)) errors.push(`${fieldPath}: expected object`);
        break;
      default:
        break;
    }
  }

  for (const fieldDef of schema.fields) {
    const value = fieldDef.path.split(".").reduce((acc, k) => (acc == null ? undefined : acc[k]), record);
    if (fieldDef.required && (value === undefined || value === null)) {
      errors.push(`${fieldDef.path}: required field missing`);
      continue;
    }
    if (value !== undefined) checkType(value, fieldDef.type, fieldDef.path);
  }

  return { valid: errors.length === 0, errors };
}

module.exports = { validate };
