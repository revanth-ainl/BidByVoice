import Link from "next/link";
import { cx } from "./ui";

/** The BidByVoice wordmark: a small voice mark, "Bid" in ink, "ByVoice" in violet. */
export function Brand({
	href = "/",
	className,
}: {
	href?: string;
	className?: string;
}) {
	return (
		<Link
			href={href}
			className={cx(
				"inline-flex items-center gap-2 font-semibold tracking-tight text-ink",
				className,
			)}
			aria-label="BidByVoice home"
		>
			<span
				aria-hidden
				className="grid size-8 place-items-center rounded-xl bg-voice-solid text-white"
			>
				<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
					<title>Voice</title>
					<g fill="currentColor">
						<rect x="3" y="9" width="2.4" height="6" rx="1.2" />
						<rect x="7.2" y="6" width="2.4" height="12" rx="1.2" />
						<rect x="11.4" y="3" width="2.4" height="18" rx="1.2" />
						<rect x="15.6" y="7" width="2.4" height="10" rx="1.2" />
						<rect x="19.8" y="10" width="1.8" height="4" rx="0.9" />
					</g>
				</svg>
			</span>
			<span className="text-lg">
				Bid<span className="text-voice">ByVoice</span>
			</span>
		</Link>
	);
}
