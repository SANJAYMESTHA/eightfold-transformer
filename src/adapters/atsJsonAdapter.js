const fs = require("fs");

function loadATSJsonSource(filePath, sourceName = "ats_json") {
  const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const candidates = data.candidates || [];
  return candidates.map((c) => ({
    source: sourceName,
    sourceType: "structured",
    raw: {
      full_name: c.name || null,
      email: c.email || null,
      phone: c.phone || null,
      headline: c.headline || null,
      skills: c.skills || [],
      experience: (c.experience || []).map((e) => ({
        company: e.company || null,
        title: e.title || null,
        start: e.start || null,
        end: e.end || null,
      })),
      education: (c.education || []).map((e) => ({
        institution: e.institution || null,
        degree: e.degree || null,
        start: e.start || null,
        end: e.end || null,
      })),
    },
  }));
}

module.exports = { loadATSJsonSource };
