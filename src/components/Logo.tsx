// The BidByVoice mark: a voice wave on a violet tile. The same geometry (src/brand/logo.json) makes the
// favicon and app icons (scripts/make-icons.py), so the mark is identical everywhere.
import { useId } from "react";
import logo from "@/brand/logo.json";

export function logoBars() {
	const { size, barWidth, gap, heights } = logo;
	const total = heights.length * barWidth + (heights.length - 1) * gap;
	const left = (size - total) / 2;
	return heights.map((h, i) => ({
		x: left + i * (barWidth + gap),
		y: (size - h) / 2,
		width: barWidth,
		height: h,
	}));
}

export function LogoMark({
	size = 32,
	className,
	title,
}: {
	size?: number;
	className?: string;
	/** Give a title only where the mark stands alone; next to the name it is decorative. */
	title?: string;
}) {
	const id = useId();
	return (
		// biome-ignore lint/a11y/noSvgWithoutTitle: decorative (aria-hidden) beside the name; a title is rendered when given
		<svg
			viewBox={`0 0 ${logo.size} ${logo.size}`}
			width={size}
			height={size}
			className={className}
			role={title ? "img" : undefined}
			aria-hidden={title ? undefined : true}
		>
			{title && <title>{title}</title>}
			<defs>
				<linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor={logo.from} />
					<stop offset="1" stopColor={logo.to} />
				</linearGradient>
			</defs>
			<rect
				width={logo.size}
				height={logo.size}
				rx={logo.radius}
				fill={`url(#${id})`}
			/>
			{logoBars().map((b) => (
				<rect
					key={b.x}
					x={b.x}
					y={b.y}
					width={b.width}
					height={b.height}
					rx={b.width / 2}
					fill={logo.bar}
				/>
			))}
		</svg>
	);
}
