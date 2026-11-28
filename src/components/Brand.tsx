import Link from "next/link";
import { LogoMark } from "./Logo";
import { cx } from "./ui";

/** The BidByVoice wordmark: the mark beside the name, in one colour. */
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
			<LogoMark size={28} className="shrink-0" />
			<span className="text-[17px] tracking-[-0.01em]">BidByVoice</span>
		</Link>
	);
}
