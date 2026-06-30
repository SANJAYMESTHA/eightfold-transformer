const fs = require("fs");

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE_RE = /(\+?\d[\d\s-]{8,14}\d)/;

/**
 * Naive free-text extractor for recruiter notes.
 * Splits on blank-line / "---" separators -> one block per candidate.
 * This is intentionally simple regex-based extraction, not real NLP -
 * good enough to demonstrate handling an unstructured source.
 */
function loadRecruiterNotesSource(filePath, sourceName = "recruiter_notes") {
  const text = fs.readFileSync(filePath, "utf8");
  const blocks = text.split(/\n-{3,}\n/).map((b) => b.trim()).filter(Boolean);

  return blocks.map((block) => {
    const nameMatch = block.match(/Candidate:\s*(.+)/i);
    const emailMatch = block.match(EMAIL_RE);
    const phoneMatch = block.match(PHONE_RE);

    return {
      source: sourceName,
      sourceType: "unstructured",
      raw: {
        full_name: nameMatch ? nameMatch[1].trim() : null,
        email: emailMatch ? emailMatch[0] : null,
        phone: phoneMatch ? phoneMatch[0] : null,
        notes_text: block,
      },
    };
  });
}

module.exports = { loadRecruiterNotesSource };
