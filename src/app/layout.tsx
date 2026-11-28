import type { Metadata, Viewport } from "next";
import { Google_Sans } from "next/font/google";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const googleSans = Google_Sans({
	subsets: ["latin"],
	weight: "variable",
	display: "swap",
	variable: "--font-google-sans",
	adjustFontFallback: false,
});

const DESCRIPTION =
	"Find government tenders by speaking. Hear today's matched tenders, check eligibility, decide Go or No-Go and track results, in Hindi, Telugu or English. No login needed.";

export const metadata: Metadata = {
	metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
	applicationName: "BidByVoice",
	title: {
		default: "BidByVoice: find government tenders by speaking",
		template: "%s · BidByVoice",
	},
	description: DESCRIPTION,
	openGraph: {
		type: "website",
		siteName: "BidByVoice",
		title: "BidByVoice: find government tenders by speaking",
		description: DESCRIPTION,
		locale: "en_IN",
	},
	twitter: {
		card: "summary_large_image",
		title: "BidByVoice: find government tenders by speaking",
		description: DESCRIPTION,
	},
	appleWebApp: { title: "BidByVoice", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	viewportFit: "cover",
	themeColor: [
		{ media: "(prefers-color-scheme: light)", color: "#ffffff" },
		{ media: "(prefers-color-scheme: dark)", color: "#090c12" },
	],
};

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html
			lang="en"
			className={`${googleSans.variable} dark h-full antialiased`}
			suppressHydrationWarning
		>
			<head>
				<script
					// biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed inline script, no user input
					dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
				/>
			</head>
			<body className="min-h-full bg-background text-ink">{children}</body>
		</html>
	);
}
