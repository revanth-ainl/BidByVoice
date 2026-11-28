import type { Metadata } from "next";
import { TendersView } from "@/components/tenders/TendersView";

export const metadata: Metadata = { title: "Tenders · BidByVoice" };

export default function Page() {
	return (
		<div className="mx-auto max-w-5xl">
			<TendersView />
		</div>
	);
}
