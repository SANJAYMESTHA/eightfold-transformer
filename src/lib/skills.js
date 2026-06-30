// Maps lots of messy real-world skill spellings to one canonical name.
// In a real system this would be a much bigger dictionary or a lookup service.
const SKILL_CANON = {
  "js": "JavaScript",
  "javascript": "JavaScript",
  "node.js": "Node.js",
  "node": "Node.js",
  "nodejs": "Node.js",
  "react": "React",
  "react.js": "React",
  "reactjs": "React",
  "mongodb": "MongoDB",
  "mongo": "MongoDB",
  "express": "Express.js",
  "express.js": "Express.js",
  "mern": "MERN Stack",
  "mern stack": "MERN Stack",
  "aws": "AWS",
  "amazon web services": "AWS",
  "docker": "Docker",
  "terraform": "Terraform",
  "azure": "Azure",
  "kubernetes": "Kubernetes",
  "k8s": "Kubernetes",
  "python": "Python",
  "java": "Java",
  "spring": "Spring",
  "spring boot": "Spring Boot",
  "sql": "SQL",
  "linux": "Linux",
  "kafka": "Kafka",
  "git": "Git",
  "github": "GitHub",
};

function canonicalizeSkill(raw) {
  if (!raw || typeof raw !== "string") return null;
  const key = raw.trim().toLowerCase();
  return SKILL_CANON[key] || titleCaseFallback(raw.trim());
}

function titleCaseFallback(s) {
  // Unknown skill: keep as-is but tidy capitalization a little.
  return s.length <= 4 ? s.toUpperCase() : s;
}

module.exports = { canonicalizeSkill };
