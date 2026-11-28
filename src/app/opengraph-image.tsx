// The image shown when a BidByVoice link is shared: the same mark as the favicon, with the promise.
import { ImageResponse } from "next/og";
import { logoSvg } from "@/brand/logo";

export const alt = "BidByVoice: find government tenders by speaking";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
	return new ImageResponse(
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				justifyContent: "center",
				padding: "0 96px",
				background: "#ffffff",
				color: "#1d1d1f",
			}}
		>
			<div style={{ display: "flex", alignItems: "center", gap: 24 }}>
				{/* biome-ignore lint/performance/noImgElement: drawn into a PNG by next/og, not a page */}
				<img
					src={`data:image/svg+xml;utf8,${encodeURIComponent(logoSvg())}`}
					width={140}
					height={140}
					alt=""
				/>
				<div style={{ display: "flex", fontSize: 56, fontWeight: 600 }}>
					BidByVoice
				</div>
			</div>
			<div
				style={{
					marginTop: 48,
					fontSize: 76,
					fontWeight: 600,
					letterSpacing: "-0.02em",
					lineHeight: 1.1,
				}}
			>
				Find government tenders by speaking.
			</div>
			<div style={{ marginTop: 24, fontSize: 32, color: "#6e6e73" }}>
				Matched tenders, eligibility, Go / No-Go and results, in Hindi, Telugu,
				Kannada or English. No login.
			</div>
		</div>,
		size,
	);
}
