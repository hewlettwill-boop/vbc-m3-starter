import { appendFile, readFile } from "fs/promises";
import path from "path";

const SEED_FILE = path.join(process.cwd(), "data", "seed-requests.csv");

// Splits CSV text into rows of fields. Handles quoted fields that contain
// commas or escaped quotes (""), and both \n and \r\n line endings.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") {
        i++;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((value) => value.trim() !== ""));
}

// Quotes a value when it contains a comma, quote, or line break, doubling any
// quotes inside it, so it reads back as a single field.
export function toCsvField(value) {
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

export async function loadSeedRequests() {
  const text = await readFile(SEED_FILE, "utf8");
  const [header, ...rows] = parseCsv(text);

  // The seed file has no id column, so ids follow file order (oldest = 1).
  return rows.map((values, index) => {
    const request = { id: index + 1 };
    header.forEach((column, i) => {
      request[column.trim()] = (values[i] || "").trim();
    });
    return request;
  });
}

// Newest first; requests created in the same second fall back to the higher id.
export function sortNewestFirst(requests) {
  return requests.sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at) || b.id - a.id
  );
}

// Appends one request to the seed file and returns it with its new id.
export async function addSeedRequest({ requester_name, location, description, priority }) {
  const text = await readFile(SEED_FILE, "utf8");
  const [header, ...rows] = parseCsv(text);

  const request = {
    id: rows.length + 1,
    // Match the seed file's format: no milliseconds, e.g. 2026-08-28T17:45:00Z.
    created_at: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    requester_name,
    location,
    description,
    priority,
    status: "New",
  };

  // Keep the file's existing line endings and make sure the new row starts on its own line.
  const newline = text.includes("\r\n") ? "\r\n" : "\n";
  const prefix = text === "" || text.endsWith("\n") ? "" : newline;
  const line = header.map((column) => toCsvField(request[column.trim()] ?? "")).join(",");

  await appendFile(SEED_FILE, prefix + line + newline, "utf8");
  return request;
}
