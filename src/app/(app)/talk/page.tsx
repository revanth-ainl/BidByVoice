import type { Metadata } from "next";
import { TalkView } from "@/components/talk/TalkView";

export const metadata: Metadata = { title: "Talk" };

export default function Page() {
	return (
		<div>
			<TalkView />
		</div>
	);
}
