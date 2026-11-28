import type { Metadata } from "next";
import { TalkView } from "@/components/talk/TalkView";

export const metadata: Metadata = { title: "Talk · BidByVoice" };

export default function Page() {
	return (
		<div className="mx-auto max-w-6xl">
			<TalkView />
		</div>
	);
}
