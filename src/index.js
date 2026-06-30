#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

const { loadCSVSource } = require("./adapters/csvAdapter");
const { loadATSJsonSource } = require("./adapters/atsJsonAdapter");
const { loadRecruiterNotesSource } = require("./adapters/recruiterNotesAdapter");
const { loadLinkedInSource } = require("./adapters/linkedinAdapter");
const { loadGithubSource } = require("./adapters/githubAdapter");
const { mergeAll } = require("./lib/merge");
const { projectRecord } = require("./lib/project");
const { validate } = require("./lib/validate");
const defaultSchema = require("../config/default.schema");

function printUsage() {
  console.log(`
Eightfold Candidate Data Transformer

Usage:
  node src/index.js --dir <samples-dir> [--config <config.json>]

Options:
  --dir      Directory containing source files (csv, json, txt). Defaults to data/samples.
  --config   Path to a custom output config JSON. If omitted, uses the default schema.

Example:
  node src/index.js --dir data/samples
  node src/index.js --dir data/samples --config config/custom_example.json
`);
}

function parseArgs(argv) {
  const args = { dir: "data/samples" };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--dir") args.dir = argv[++i];
    if (argv[i] === "--config") args.config = argv[++i];
    if (argv[i] === "--help" || argv[i] === "-h") args.help = true;
  }
  return args;
}

function loadAllSources(dir) {
  const all = [];
  const files = fs.readdirSync(dir);

  for (const file of files) {
    const full = path.join(dir, file);
    try {
      if (file.endsWith(".csv")) {
        all.push(...loadCSVSource(full));
      } else if (file === "ats_export.json") {
        all.push(...loadATSJsonSource(full));
      } else if (file === "linkedin_export.json") {
        all.push(...loadLinkedInSource(full));
      } else if (file === "github_export.json") {
        all.push(...loadGithubSource(full));
      } else if (file.endsWith(".txt")) {
        all.push(...loadRecruiterNotesSource(full));
      }
      // Unknown/garbage file types are skipped, not crashed on - see "robust" constraint.
    } catch (err) {
      console.error(`[warn] skipping unreadable/garbage source "${file}": ${err.message}`);
    }
  }
  return all;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) return printUsage();

  if (!fs.existsSync(args.dir)) {
    console.error(`Input directory not found: ${args.dir}`);
    process.exit(1);
  }

  const rawRecords = loadAllSources(args.dir);
  const canonicalRecords = mergeAll(rawRecords);

  let config = defaultSchema;
  if (args.config) {
    config = JSON.parse(fs.readFileSync(args.config, "utf8"));
  }

  const results = [];
  for (const record of canonicalRecords) {
    const projection = projectRecord(record, config);
    if (!projection.ok) {
      console.error(`[error] candidate ${record.candidate_id}: ${projection.errors.join("; ")}`);
      continue;
    }
    const { valid, errors } = validate(projection.output, config);
    if (!valid) {
      console.error(`[validation failed] candidate ${record.candidate_id}: ${errors.join("; ")}`);
      continue;
    }
    results.push(projection.output);
  }

  console.log(JSON.stringify(results, null, 2));
}

main();
