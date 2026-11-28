"use client";
// Something failed while showing a page: say so plainly and offer a way on. Saved demo data is not touched.
import { useEffect } from "react";
import { IconReset } from "@/components/icons";
import { LogoMark } from "@/components/Logo";
import { Button, ButtonLink } from "@/components/ui";

export default function ErrorPage({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		console.error(error);
	}, [error]);

	return (
		<main className="grid min-h-dvh place-items-center bg-background px-6">
			<div className="max-w-md text-center">
				<LogoMark size={56} className="mx-auto" />
				<h1 className="mt-6 text-3xl font-semibold tracking-tight">
					Something went wrong
				</h1>
				<p className="mt-3 text-muted">
					This screen could not be shown. Your saved demo data is safe. Try
					again, or go back to Talk.
				</p>
				<div className="mt-8 flex flex-wrap justify-center gap-3">
					<Button variant="voice" size="lg" onClick={reset}>
						<IconReset className="size-5" />
						Try again
					</Button>
					<ButtonLink href="/talk" variant="outline" size="lg">
						Go to Talk
					</ButtonLink>
				</div>
			</div>
		</main>
	);
}
