"use client";
// The app frame, in the manner of Linear and Stripe: a quiet sidebar with live counts and the company it
// works for, a slim top bar with the screen's title and its actions, and a tab bar on phones.
// There is no sign-in anywhere: every screen opens directly. The mic is on every screen: a floating mic
// on wide screens, the raised centre of the tab bar on phones, and a voice sheet that listens in place.
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
	type ComponentType,
	type ReactNode,
	type SVGProps,
	useMemo,
} from "react";
import { todayFigures } from "@/domain/today";
import { useDemoSelect, useScored } from "@/state/store";
import { Brand } from "./Brand";
import { ConnectionChip } from "./ConnectionChip";
import { IconClock, IconList, IconMic, IconSpeaker } from "./icons";
import { LogoMark } from "./Logo";
import { PAGE_ACTIONS_ID } from "./PageActions";
import { cx } from "./ui";
import { NoKeyBanner } from "./voice/NoKeyBanner";
import {
	FloatingMic,
	TabBarMic,
	TopBarVoice,
	VoiceSheet,
	VoiceWiring,
} from "./voice/VoiceLayer";

type NavItem = {
	href: string;
	label: string;
	icon: ComponentType<SVGProps<SVGSVGElement>>;
	/** A shorter label for the phone tab bar. */
	short?: string;
};

export const NAV: NavItem[] = [
	{ href: "/talk", label: "Talk", icon: IconMic },
	{ href: "/tenders", label: "Tenders", icon: IconList },
	{
		href: "/activity",
		label: "Activity log",
		icon: IconClock,
		short: "Activity",
	},
];

const VOICE_TAB: NavItem = {
	href: "/voice",
	label: "Voice settings",
	icon: IconSpeaker,
	short: "Voice",
};

/** What each count beside the menu means, for the tooltip and screen readers. */
const COUNT_TITLE: Record<string, (n: number) => string> = {
	"/talk": (n) => `${n} waiting for your approval`,
	"/tenders": (n) => `${n} new matches since you last looked`,
};

function isActive(pathname: string, href: string) {
	return pathname === href || pathname.startsWith(`${href}/`);
}

/** Live counts beside the menu: approvals waiting on Talk, new matches on Tenders. */
function useCounts(): Record<string, number> {
	const scored = useScored();
	const requests = useDemoSelect((s) => s.requests);
	return useMemo(() => {
		if (!scored || !requests) return {} as Record<string, number>;
		const f = todayFigures(scored, requests);
		return { "/talk": f.waiting, "/tenders": f.newMatches };
	}, [scored, requests]);
}

function initials(name: string) {
	return name
		.split(/\s+/)
		.filter((w) => /^[A-Za-z]/.test(w))
		.slice(0, 2)
		.map((w) => w[0]?.toUpperCase())
		.join("");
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
	const counts = useCounts();
	const company = useDemoSelect((s) => s.profile.company_name);
	const title =
		NAV.find((n) => isActive(pathname, n.href))?.label ??
		(isActive(pathname, "/voice") ? "Voice" : "BidByVoice");

	return (
		<div className="flex min-h-dvh bg-background">
			{/* Sidebar (wide screens) */}
			<aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-surface px-3 pb-3 pt-4 md:flex">
				<Brand className="px-2" />
				<nav aria-label="Main" className="mt-6">
					<ul className="space-y-px">
						{NAV.map((item) => {
							const active = isActive(pathname, item.href);
							const n = counts[item.href] ?? 0;
							return (
								<li key={item.href}>
									<Link
										href={item.href}
										aria-current={active ? "page" : undefined}
										className={cx(
											"flex h-8 items-center gap-2.5 rounded-md px-2 text-[14px] transition-colors",
											active
												? "bg-black/[0.06] font-medium text-ink dark:bg-white/10"
												: "text-ink/75 hover:bg-black/[0.04] hover:text-ink dark:hover:bg-white/5",
										)}
									>
										<item.icon
											className={cx(
												"size-4",
												active ? "text-ink" : "text-muted",
											)}
										/>
										<span className="flex-1">{item.label}</span>
										{n > 0 && (
											<span
												title={COUNT_TITLE[item.href]?.(n)}
												className="min-w-5 rounded-full bg-black/[0.06] px-1.5 text-center text-[11px] font-semibold tabular-nums text-muted dark:bg-white/10"
											>
												{n}
											</span>
										)}
									</Link>
								</li>
							);
						})}
					</ul>
				</nav>

				<Link
					href="/voice"
					aria-current={isActive(pathname, "/voice") ? "page" : undefined}
					className={cx(
						"mt-auto flex h-8 items-center gap-2.5 rounded-md px-2 text-[14px] transition-colors",
						isActive(pathname, "/voice")
							? "bg-black/[0.06] font-medium text-ink dark:bg-white/10"
							: "text-ink/75 hover:bg-black/[0.04] hover:text-ink dark:hover:bg-white/5",
					)}
				>
					<IconSpeaker className="size-4 text-muted" />
					Voice settings
				</Link>

				{/* The company it works for, and where its tenders come from. */}
				<div className="mt-2 flex items-center gap-2.5 rounded-lg px-2 py-2">
					<span className="grid size-8 shrink-0 place-items-center rounded-md bg-ink text-[12px] font-semibold text-background">
						{company ? initials(company) : ""}
					</span>
					<span className="min-w-0 flex-1 leading-tight">
						<span className="block truncate text-[13px] font-medium">
							{company ?? "Your company"}
						</span>
						<ConnectionChip className="text-[12px] text-muted" />
					</span>
				</div>
			</aside>

			<div className="flex min-w-0 flex-1 flex-col">
				{/* Top bar and, until a voice key is set, the red strip under it: both stay in view. */}
				<div className="sticky top-0 z-20">
					{/* Top bar: the screen's title and actions, then language and settings. */}
					<header className="flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-xl md:px-6">
						<LogoMark size={24} className="shrink-0 md:hidden" />
						<h1 className="text-[15px] font-semibold">{title}</h1>
						<div id={PAGE_ACTIONS_ID} className="flex items-center gap-2" />
						<div className="ml-auto flex items-center gap-2">
							<TopBarVoice />
							{topBarExtra}
						</div>
					</header>
					<NoKeyBanner />
				</div>

				<main
					id="main"
					className={cx(
						"flex-1 px-4 pb-32 pt-6 md:px-8",
						isActive(pathname, "/talk") ? "md:pb-10" : "md:pb-28",
					)}
				>
					{children}
				</main>
			</div>

			{/* Tab bar (phones) */}
			<nav
				aria-label="Main"
				className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
			>
				<ul className="grid grid-cols-5 items-end">
					{[...NAV.slice(0, 2), null, NAV[2], VOICE_TAB].map((item) =>
						item === null ? (
							<li key="mic" className="flex justify-center">
								<TabBarMic />
							</li>
						) : (
							<li key={item.href}>
								<Link
									href={item.href}
									aria-current={
										isActive(pathname, item.href) ? "page" : undefined
									}
									className={cx(
										"flex flex-col items-center gap-0.5 pb-1.5 pt-2 text-[11px] font-medium",
										isActive(pathname, item.href) ? "text-voice" : "text-muted",
									)}
								>
									<item.icon className="size-6" />
									{item.short ?? item.label}
								</Link>
							</li>
						),
					)}
				</ul>
			</nav>

			<VoiceWiring />
			<FloatingMic />
			<VoiceSheet />
		</div>
	);
}
