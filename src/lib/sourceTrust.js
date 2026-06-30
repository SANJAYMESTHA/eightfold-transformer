// Higher number = more trusted when two sources disagree on a field value.
// Rationale: ATS data is usually entered/verified during the hiring process,
// LinkedIn is self-reported but structured, recruiter notes and resumes are
// freeform and most error-prone.
const SOURCE_TRUST = {
  ats_json: 90,
  ats_csv: 85,
  linkedin: 60,
  github: 55,
  recruiter_notes: 40,
  resume_text: 35,
};

function trustOf(sourceName) {
  return SOURCE_TRUST[sourceName] ?? 30;
}

module.exports = { SOURCE_TRUST, trustOf };
