// Which voice keys are set (BBV-53). Booleans, the source and the last characters only.
import type { NextRequest } from "next/server";
import { KEY_COOKIE, keyStatus, unseal } from "@/speech/server/keys";
import { fakeEnabled } from "@/speech/server/registry";

export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
	const fake = fakeEnabled();
	return Response.json(
		{
			keys: keyStatus(
				unseal(req.cookies.get(KEY_COOKIE)?.value),
				process.env,
				fake,
			),
			fake,
		},
		{ headers: { "Cache-Control": "no-store" } },
	);
}
