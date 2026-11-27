import {
  addSeedRequest,
  loadSeedRequests,
  sortNewestFirst,
} from "../../../lib/requests";

const LOCATIONS = ["Minneapolis", "Chicago", "Denver", "Austin"];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const MAX_DESCRIPTION_LENGTH = 500;

// Checked in the same order as the form, so the first problem reported is the
// first one the coordinator sees on the page.
const REQUIRED_FIELDS = [
  ["requester_name", "Requester name"],
  ["location", "Location"],
  ["description", "Description"],
  ["priority", "Priority"],
];

// Returns the cleaned fields, or an error message naming the first field that fails.
function validateNewRequest(body) {
  const fields = {};
  for (const [key, label] of REQUIRED_FIELDS) {
    // Anything that isn't text (a number, a list, null) is treated as missing.
    const value = typeof body[key] === "string" ? body[key].trim() : "";
    if (value === "") {
      return { error: `${label} is required.` };
    }
    fields[key] = value;
  }

  if (!LOCATIONS.includes(fields.location)) {
    return { error: "Location must be Minneapolis, Chicago, Denver, or Austin." };
  }

  if (!PRIORITIES.includes(fields.priority)) {
    return { error: "Priority must be Low, Medium, High, or Urgent." };
  }

  // Count characters as people see them, so an emoji counts as one, not two.
  const descriptionLength = [...fields.description].length;
  if (descriptionLength > MAX_DESCRIPTION_LENGTH) {
    return {
      error: `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer (it is ${descriptionLength}).`,
    };
  }

  return { fields };
}

export async function GET() {
  try {
    const requests = sortNewestFirst(await loadSeedRequests());
    return Response.json({ requests }, { status: 200 });
  } catch (error) {
    console.error("GET /api/requests failed:", error);
    return Response.json(
      { error: "Could not load service requests. Please try again." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch (error) {
    return Response.json(
      { error: "The request body must be valid JSON." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json(
      { error: "The request body must be a JSON object." },
      { status: 400 }
    );
  }

  const { fields, error } = validateNewRequest(body);
  if (error) {
    return Response.json({ error }, { status: 400 });
  }

  try {
    const saved = await addSeedRequest(fields);
    return Response.json({ request: saved }, { status: 201 });
  } catch (error) {
    console.error("POST /api/requests failed:", error);
    return Response.json(
      { error: "Could not save the request. Please try again." },
      { status: 500 }
    );
  }
}
