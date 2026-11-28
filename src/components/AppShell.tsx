"use client";
// The app frame, kept quiet: a slim sidebar on wide screens, a tab bar on phones, and a light top bar.
// There is no sign-in anywhere: every screen opens directly.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { Brand } from "./Brand";
import { ConnectionChip } from "./ConnectionChip";
import { IconClock, IconList, IconMic } from "./icons";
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
	/** Controls at the right of the top bar (language, settings). */
	topBarExtra?: ReactNode;
}) {
	const pathname = usePathname();

	return (
		<div className="flex min-h-dvh bg-background">
			{/* Sidebar (wide screens) */}
			<aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-border bg-surface/80 px-3 pb-4 pt-5 backdrop-blur-xl md:flex">
				<Brand className="px-2" />
				<nav aria-label="Main" className="mt-7">
					<ul className="space-y-0.5">
						{NAV.map((item) => {
							const active = isActive(pathname, item.href);
							return (
								<li key={item.href}>
									<Link
										href={item.href}
										aria-current={active ? "page" : undefined}
										className={cx(
											"flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
											active
												? "bg-black/[0.06] font-semibold text-ink dark:bg-white/10"
												: "text-ink/80 hover:bg-black/[0.04] dark:hover:bg-white/5",
										)}
									>
										<item.icon
											className={cx(
												"size-[18px]",
												active ? "text-voice" : "text-muted",
											)}
										/>
										{item.label}
									</Link>
								</li>
							);
						})}
					</ul>
				</nav>
				<p className="mt-auto px-2.5 text-xs leading-relaxed text-muted">
					A prototype on sample data. No login; your changes stay in this
					browser.
				</p>
			</aside>

			<div className="flex min-w-0 flex-1 flex-col">
				{/* Top bar */}
				<header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-background/80 px-4 backdrop-blur-xl md:px-6">
					<Brand className="md:hidden" />
					<div className="ml-auto flex items-center gap-2">
						<ConnectionChip />
						{topBarExtra}
					</div>
				</header>

				<main id="main" className="flex-1 px-4 pb-28 pt-6 md:px-8 md:pb-10">
					{children}
				</main>
			</div>

			{/* Tab bar (phones) */}
			<nav
				aria-label="Main"
				className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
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
										"flex flex-col items-center gap-0.5 pb-1.5 pt-2 text-[11px] font-medium",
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
