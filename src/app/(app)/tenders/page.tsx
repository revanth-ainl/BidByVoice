import type { Metadata } from "next";
import { TendersView } from "@/components/tenders/TendersView";

export const metadata: Metadata = { title: "Tenders" };

export default function Page() {
	return (
		<div>
			<TendersView />
		</div>
	);
}
