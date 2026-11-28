// The BidByVoice mark in the app: a tender page that speaks, on a blue tile. Its geometry lives in
// src/brand/logo.ts, which also makes the favicon, app icons and share image, so it is identical everywhere.
import { useId } from "react";
import { LOGO, logoBars } from "@/brand/logo";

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
			viewBox={`0 0 ${LOGO.size} ${LOGO.size}`}
			width={size}
			height={size}
			className={className}
			role={title ? "img" : undefined}
			aria-hidden={title ? undefined : true}
		>
			{title && <title>{title}</title>}
			<defs>
				<linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor={LOGO.tile.top} />
					<stop offset="1" stopColor={LOGO.tile.bottom} />
				</linearGradient>
			</defs>
			<rect
				width={LOGO.size}
				height={LOGO.size}
				rx={LOGO.radius}
				fill={`url(#${id})`}
			/>
			<path d={LOGO.page.d} fill={LOGO.page.fill} />
			<path d={LOGO.fold.d} fill={LOGO.fold.fill} />
			{logoBars().map((b) => (
				<rect
					key={b.x}
					x={b.x}
					y={b.y}
					width={b.width}
					height={b.height}
					rx={b.width / 2}
					fill={LOGO.wave.fill}
				/>
			))}
		</svg>
	);
}
