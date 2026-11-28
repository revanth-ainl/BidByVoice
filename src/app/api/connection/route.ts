import { connectionStatus } from "@/data/source";

// Read the settings at request time, not at build time.
export const dynamic = "force-dynamic";

export function GET() {
	return Response.json(connectionStatus());
}
