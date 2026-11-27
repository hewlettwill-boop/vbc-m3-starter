import { createClient } from "@supabase/supabase-js";

const TABLE = "entries";
const COLUMNS = "id, created_at, requester_name, location, description, priority, status";

let client;

// Created on first use, so a missing setting shows up as a clean 500 from the
// endpoint instead of crashing the app when it starts.
function getSupabase() {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_ANON_KEY;
    if (!url || !key) {
      throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY must both be set.");
    }
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}

// Supabase returns timestamps like 2026-08-28T17:45:00+00:00; the API contract
// uses 2026-08-28T17:45:00Z, so convert to that format.
function toRequest(row) {
  return {
    ...row,
    created_at: new Date(row.created_at).toISOString().replace(/\.\d{3}Z$/, "Z"),
  };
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

// Every request, newest first; requests created at the same moment fall back to the higher id.
export async function listRequests() {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (error) {
    throw new Error(`Supabase select failed: ${error.message}`);
  }
  return data.map(toRequest);
}

// Saves one request with status "New" and returns it as stored, with its new id.
// The database fills in id and created_at.
export async function addRequest({ requester_name, location, description, priority }) {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .insert({ requester_name, location, description, priority, status: "New" })
    .select(COLUMNS)
    .single();

  if (error) {
    throw new Error(`Supabase insert failed: ${error.message}`);
  }
  return toRequest(data);
}
