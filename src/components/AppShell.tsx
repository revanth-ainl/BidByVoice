"use client";
// The app frame: a left sidebar on wide screens, a bottom bar on phones, and a top bar.
// There is no sign-in anywhere: every screen opens directly.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { Brand } from "./Brand";
import { IconClock, IconList, IconMic } from "./icons";
import { ThemeToggle } from "./ThemeToggle";
import { cx } from "./ui";

type NavItem = {
	href: string;
	label: string;
	icon: ComponentType<SVGProps<SVGSVGElement>>;
};

export const NAV: NavItem[] = [
	{ href: "/talk", label: "Talk", icon: IconMic },
	{ href: "/tenders", label: "Tenders", icon: IconList },
	{ href: "/activity", label: "Activity log", icon: IconClock },
];

function isActive(pathname: string, href: string) {
	return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({
	children,
	topBarExtra,
}: {
	children: ReactNode;
	/** Controls placed in the top bar before the theme switch (language, reset). */
	topBarExtra?: ReactNode;
}) {
	const pathname = usePathname();

	return (
		<div className="flex min-h-dvh bg-surface">
			{/* Sidebar (wide screens) */}
			<aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-card px-3 py-4 md:flex">
				<Brand className="px-2" />
				<nav aria-label="Main" className="mt-8">
					<ul className="space-y-1">
						{NAV.map((item) => {
							const active = isActive(pathname, item.href);
							return (
								<li key={item.href}>
									<Link
										href={item.href}
										aria-current={active ? "page" : undefined}
										className={cx(
											"flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
											active
												? "bg-voice-soft text-voice"
												: "text-muted hover:bg-surface hover:text-ink",
										)}
									>
										<item.icon className="size-5" />
										{item.label}
									</Link>
								</li>
							);
						})}
					</ul>
				</nav>
				<div className="mt-auto rounded-xl border border-border bg-surface p-3 text-xs leading-relaxed text-muted">
					<p className="font-medium text-ink">No login needed</p>
					<p className="mt-1">
						A prototype on sample data. Your changes stay in this browser.
					</p>
				</div>
			</aside>

			<div className="flex min-w-0 flex-1 flex-col">
				{/* Top bar */}
				<header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-border bg-card/90 px-4 backdrop-blur md:px-6">
					<Brand className="md:hidden" />
					<span className="hidden text-sm text-muted md:inline">
						Find bids for your company, by voice
					</span>
					<div className="ml-auto flex items-center gap-2">
						<span className="hidden items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-muted sm:inline-flex">
							<span aria-hidden className="size-1.5 rounded-full bg-warn" />
							Sample data
						</span>
						{topBarExtra}
						<ThemeToggle />
					</div>
				</header>

				<main id="main" className="flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10">
					{children}
				</main>
			</div>

			{/* Bottom bar (phones) */}
			<nav
				aria-label="Main"
				className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
			>
				<ul className="grid grid-cols-3">
					{NAV.map((item) => {
						const active = isActive(pathname, item.href);
						return (
							<li key={item.href}>
								<Link
									href={item.href}
									aria-current={active ? "page" : undefined}
									className={cx(
										"flex flex-col items-center gap-1 py-2.5 text-xs font-medium",
										active ? "text-voice" : "text-muted",
									)}
								>
									<item.icon className="size-6" />
									{item.label}
								</Link>
							</li>
						);
					})}
				</ul>
			</nav>
		</div>
	);
}
