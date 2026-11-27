import {
  loadSeedRequests,
  sortNewestFirst,
  toCsvField,
} from "../../../lib/requests";

const COLUMNS = [
  "id",
  "created_at",
  "requester_name",
  "location",
  "description",
  "priority",
  "status",
];

// Spreadsheet apps run a cell starting with = + - @ as a formula, so a request
// typed as "=HYPERLINK(...)" could do something when the export is opened.
// A leading apostrophe makes the cell plain text.
function safeCell(value) {
  const text = String(value ?? "");
  return toCsvField(/^[=+\-@\t\r]/.test(text) ? "'" + text : text);
}

export async function GET() {
  try {
    const requests = sortNewestFirst(await loadSeedRequests());
    const lines = [
      COLUMNS.join(","),
      ...requests.map((r) => COLUMNS.map((column) => safeCell(r[column])).join(",")),
    ];

    // The byte-order mark tells Excel the file is UTF-8, so characters like the
    // em dash in the seed data don't come out garbled. Lines end in \r\n per the CSV standard.
    const csv = "﻿" + lines.join("\r\n") + "\r\n";

    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="morrowlane-requests.csv"',
      },
    });
  } catch (error) {
    console.error("GET /api/export failed:", error);
    return Response.json(
      { error: "Could not export service requests. Please try again." },
      { status: 500 }
    );
  }
}
