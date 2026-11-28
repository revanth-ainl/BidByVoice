import Link from "next/link";
import { LogoMark } from "./Logo";
import { cx } from "./ui";

/** The BidByVoice wordmark: the mark, "Bid" in ink, "ByVoice" in violet. */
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
			<LogoMark size={32} className="shrink-0 drop-shadow-sm" />
			<span className="text-lg">
				Bid<span className="text-voice">ByVoice</span>
			</span>
		</Link>
	);
}
