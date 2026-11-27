import { loadSeedRequests } from "../../../lib/requests";

// "YYYY-MM" in UTC, so a request's month doesn't shift with the server's timezone.
function monthKey(date) {
  return date.toISOString().slice(0, 7);
}

export async function GET() {
  try {
    const requests = await loadSeedRequests();
    const open = requests.filter((r) => r.status !== "Complete");

    // "This month" means the month of the most recent request in the data,
    // not today's month, so the tile stays meaningful whenever the app runs.
    let completedThisMonth = 0;
    if (requests.length > 0) {
      const latest = new Date(
        Math.max(...requests.map((r) => new Date(r.created_at).getTime()))
      );
      const latestMonth = monthKey(latest);
      completedThisMonth = requests.filter(
        (r) =>
          r.status === "Complete" &&
          monthKey(new Date(r.created_at)) === latestMonth
      ).length;
    }

    return Response.json(
      {
        open_requests: open.length,
        urgent_open: open.filter((r) => r.priority === "Urgent").length,
        completed_this_month: completedThisMonth,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/summary failed:", error);
    return Response.json(
      { error: "Could not load the summary. Please try again." },
      { status: 500 }
    );
  }
}
