import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
	title: "BidByVoice",
	description: "Government tenders by voice for India's small businesses.",
};

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="en">
			<body>{children}</body>
		</html>
	);
}
