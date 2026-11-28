import type { Metadata } from "next";
import { ActivityView } from "@/components/ActivityView";

export const metadata: Metadata = { title: "Activity log · BidByVoice" };

export default function Page() {
	return (
		<div className="mx-auto max-w-4xl">
			<ActivityView />
		</div>
	);
}
