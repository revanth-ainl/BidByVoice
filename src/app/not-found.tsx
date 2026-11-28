import type { Metadata } from "next";
import { IconArrowRight, IconMic } from "@/components/icons";
import { LogoMark } from "@/components/Logo";
import { ButtonLink } from "@/components/ui";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
	return (
		<main className="grid min-h-dvh place-items-center bg-background px-6">
			<div className="max-w-md text-center">
				<LogoMark size={56} className="mx-auto" />
				<p className="mt-6 text-sm font-semibold uppercase tracking-wider text-voice">
					404
				</p>
				<h1 className="mt-2 text-3xl font-semibold tracking-tight">
					This page does not exist
				</h1>
				<p className="mt-3 text-muted">
					The link may be old or mistyped. Everything in BidByVoice starts from
					Talk.
				</p>
				<div className="mt-8 flex flex-wrap justify-center gap-3">
					<ButtonLink href="/talk" variant="voice" size="lg">
						<IconMic className="size-5" />
						Start without login
					</ButtonLink>
					<ButtonLink href="/" variant="outline" size="lg">
						Home
						<IconArrowRight className="size-4" />
					</ButtonLink>
				</div>
			</div>
		</main>
	);
}
