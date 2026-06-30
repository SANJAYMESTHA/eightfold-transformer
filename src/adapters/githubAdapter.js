const fs = require("fs");

function loadGithubSource(filePath, sourceName = "github") {
  const profiles = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return profiles.map((p) => ({
    source: sourceName,
    sourceType: "unstructured",
    raw: {
      full_name: p.name || null,
      headline: p.bio || null,
      skills: p.languages || [],
      link: p.profile_url || null,
    },
  }));
}

module.exports = { loadGithubSource };
