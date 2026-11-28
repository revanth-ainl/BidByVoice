import type { Metadata } from "next";

export const metadata: Metadata = { title: "Activity log · BidByVoice" };

export default function Page() {
	return (
		<div className="mx-auto max-w-5xl">
			<h1 className="text-2xl font-semibold tracking-tight">Activity log</h1>
		</div>
	);
}
