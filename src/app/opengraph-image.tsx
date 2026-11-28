// The image shown when a BidByVoice link is shared: the same mark as the favicon, with the promise.
import { ImageResponse } from "next/og";
import logo from "@/brand/logo.json";
import { logoBars } from "@/components/Logo";

export const alt = "BidByVoice: find government tenders by speaking";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
	const scale = 2.2;
	return new ImageResponse(
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				justifyContent: "center",
				padding: "0 96px",
				background: "linear-gradient(135deg, #090c12 0%, #1b1238 100%)",
				color: "#eef1f6",
			}}
		>
			<div style={{ display: "flex", alignItems: "center", gap: 24 }}>
				<div
					style={{
						width: logo.size * scale,
						height: logo.size * scale,
						borderRadius: logo.radius * scale,
						background: `linear-gradient(135deg, ${logo.from}, ${logo.to})`,
						position: "relative",
						display: "flex",
					}}
				>
					{logoBars().map((b) => (
						<div
							key={b.x}
							style={{
								position: "absolute",
								left: b.x * scale,
								top: b.y * scale,
								width: b.width * scale,
								height: b.height * scale,
								borderRadius: b.width * scale,
								background: logo.bar,
							}}
						/>
					))}
				</div>
				<div style={{ display: "flex", fontSize: 64, fontWeight: 700 }}>
					Bid<span style={{ color: "#c4b5fd" }}>ByVoice</span>
				</div>
			</div>
			<div
				style={{
					marginTop: 48,
					fontSize: 72,
					fontWeight: 700,
					lineHeight: 1.1,
				}}
			>
				Find government tenders by speaking.
			</div>
			<div style={{ marginTop: 24, fontSize: 32, color: "#a3acba" }}>
				Matched tenders, eligibility, Go / No-Go and results, in Hindi, Telugu
				or English. No login.
			</div>
		</div>,
		size,
	);
}
