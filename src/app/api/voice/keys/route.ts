// Save or remove a voice key typed in Settings → Voice (BBV-53). It goes into an encrypted cookie that page
// scripts cannot read; the response never contains the key.
import { type NextRequest, NextResponse } from "next/server";
import {
	isFamily,
	KEY_COOKIE,
	keyStatus,
	plausibleKey,
	seal,
	unseal,
} from "@/speech/server/keys";
import { fakeEnabled } from "@/speech/server/registry";

export const dynamic = "force-dynamic";

function respond(req: NextRequest, stored: ReturnType<typeof unseal>) {
	const res = NextResponse.json({
		keys: keyStatus(stored, process.env, fakeEnabled()),
	});
	const empty = Object.keys(stored).length === 0;
	res.cookies.set(KEY_COOKIE, empty ? "" : seal(stored), {
		httpOnly: true,
		sameSite: "strict",
		secure: req.nextUrl.protocol === "https:",
		path: "/",
		maxAge: empty ? 0 : 60 * 60 * 24 * 180,
	});
	return res;
}

export async function POST(req: NextRequest) {
	const body = (await req.json().catch(() => null)) as {
		family?: unknown;
		key?: unknown;
		region?: unknown;
	} | null;
	const family = body?.family;
	const key = typeof body?.key === "string" ? body.key.trim() : "";
	const region =
		typeof body?.region === "string" && body.region.trim()
			? body.region.trim().toLowerCase()
			: null;
	if (!isFamily(family) || (family === "fake" && !fakeEnabled()))
		return Response.json({ error: "unknown_provider" }, { status: 400 });
	if (!plausibleKey(key))
		return Response.json({ error: "key_format" }, { status: 400 });
	if (region !== null && !/^[a-z0-9-]{2,40}$/.test(region))
		return Response.json({ error: "region_format" }, { status: 400 });
	const stored = unseal(req.cookies.get(KEY_COOKIE)?.value);
	stored[family] = { key, region };
	return respond(req, stored);
}

export function DELETE(req: NextRequest) {
	const family = req.nextUrl.searchParams.get("family");
	if (!isFamily(family))
		return Response.json({ error: "unknown_provider" }, { status: 400 });
	const stored = unseal(req.cookies.get(KEY_COOKIE)?.value);
	delete stored[family];
	return respond(req, stored);
}
