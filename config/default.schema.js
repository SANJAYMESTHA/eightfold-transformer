// Default schema = every field in the fixed output spec, exact field list/order, no remapping.
module.exports = {
  fields: [
    { path: "candidate_id", from: "candidate_id", type: "string", required: true },
    { path: "full_name", from: "full_name", type: "string", required: true },
    { path: "emails", from: "emails", type: "array" },
    { path: "phones", from: "phones", type: "array" },
    { path: "location", from: "location", type: "object" },
    { path: "links", from: "links", type: "object" },
    { path: "headline", from: "headline", type: "string" },
    { path: "years_experience", from: "years_experience", type: "number" },
    { path: "skills", from: "skills", type: "array" },
    { path: "experience", from: "experience", type: "array" },
    { path: "education", from: "education", type: "array" },
    { path: "provenance", from: "provenance", type: "array" },
    { path: "overall_confidence", from: "overall_confidence", type: "number", required: true },
  ],
  include_provenance: true,
  include_confidence: true,
  on_missing: "null",
};
