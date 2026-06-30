const fs = require("fs");

function loadLinkedInSource(filePath, sourceName = "linkedin") {
  const profiles = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return profiles.map((p) => ({
    source: sourceName,
    sourceType: "unstructured",
    raw: {
      full_name: p.full_name || null,
      headline: p.headline || null,
      location_text: p.location_text || null,
      skills: p.skills_listed || [],
      link: p.source_url || null,
    },
  }));
}

module.exports = { loadLinkedInSource };
