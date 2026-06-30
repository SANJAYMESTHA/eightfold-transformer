const fs = require("fs");

// Very small CSV parser sufficient for the sample files (no quoted-comma edge cases beyond
// what's in our sample data). For production, swap in a real CSV lib like papaparse/csv-parse.
function parseCSV(text) {
  const lines = text.trim().split("\n");
  const headers = splitCSVLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = splitCSVLine(line);
    const row = {};
    headers.forEach((h, i) => (row[h.trim()] = (cells[i] || "").trim()));
    return row;
  });
}

function splitCSVLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

/**
 * @returns array of raw extracted records, each tagged with source metadata.
 */
function loadCSVSource(filePath, sourceName = "ats_csv") {
  const text = fs.readFileSync(filePath, "utf8");
  const rows = parseCSV(text);
  return rows.map((row) => ({
    source: sourceName,
    sourceType: "structured",
    raw: {
      full_name: row.name || null,
      email: row.email || null,
      phone: row.phone || null,
      headline: row.current_title || null,
      location_text: row.location || null,
      company: row.company || null,
    },
  }));
}

module.exports = { loadCSVSource };
