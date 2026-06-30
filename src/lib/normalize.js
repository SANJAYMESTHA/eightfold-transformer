// Normalizers. Each function should NEVER throw on bad input -
// it should return null and let the caller mark the field as missing/low-confidence.

// Very small country name -> ISO 3166 alpha-2 lookup for the demo.
const COUNTRY_MAP = {
  india: "IN",
  "united states": "US",
  usa: "US",
  "united kingdom": "GB",
  uk: "GB",
  germany: "DE",
  canada: "CA",
};

function normalizePhoneE164(raw, defaultCountryCode = "+91") {
  if (!raw) return null;
  let digits = String(raw).replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) {
    return /^\+\d{10,15}$/.test(digits) ? digits : null;
  }
  digits = digits.replace(/^0+/, ""); // strip trunk-prefix zero
  if (digits.length === 10) {
    return `${defaultCountryCode}${digits}`;
  }
  if (digits.length > 10 && digits.length <= 15) {
    return `+${digits}`;
  }
  return null;
}

function normalizeDateYYYYMM(raw) {
  if (!raw) return null;
  const s = String(raw).trim();

  // Already YYYY-MM
  if (/^\d{4}-\d{2}$/.test(s)) return s;

  // YYYY-MM-DD -> truncate
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 7);

  // MM/YYYY or MM-YYYY
  let m = s.match(/^(\d{1,2})[\/\-](\d{4})$/);
  if (m) return `${m[2]}-${m[1].padStart(2, "0")}`;

  // "June 2025" / "Jun 2025"
  m = s.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (m) {
    const months = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
    const idx = months.indexOf(m[1].slice(0, 3).toLowerCase());
    if (idx >= 0) return `${m[2]}-${String(idx + 1).padStart(2, "0")}`;
  }

  return null;
}

function parseLocation(raw) {
  // "City, Region, Country" style free text -> {city, region, country}
  if (!raw) return { city: null, region: null, country: null };
  const parts = String(raw).split(",").map((p) => p.trim()).filter(Boolean);
  const countryRaw = parts[parts.length - 1] || null;
  const country = countryToISO(countryRaw);
  return {
    city: parts[0] || null,
    region: parts.length > 2 ? parts[1] : null,
    country,
  };
}

function countryToISO(raw) {
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  return COUNTRY_MAP[key] || (raw.length === 2 ? raw.toUpperCase() : null);
}

module.exports = {
  normalizePhoneE164,
  normalizeDateYYYYMM,
  parseLocation,
  countryToISO,
};
