// The homepage: a calm product page. No sign-in anywhere: "Start without login" opens Talk directly.
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { Reveal } from "@/components/home/Reveal";
import { Showcase } from "@/components/home/Showcase";
import { VoiceDemo } from "@/components/home/VoiceDemo";
import {
	IconChevronRight,
	IconGlobe,
	IconMic,
	IconShield,
} from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ButtonLink } from "@/components/ui";

const LINKS = [
	{ href: "#inside", label: "Inside" },
	{ href: "#voice", label: "Why voice" },
	{ href: "#how", label: "How it works" },
	{ href: "#languages", label: "Languages" },
];

const REASONS = [
	{
		icon: IconMic,
		title: "Your hands are busy.",
		body: "On a site, at a supplier or on the road. Turn on Hands-free and it listens after every answer, so you never need the screen.",
	},
	{
		icon: IconGlobe,
		title: "Your language.",
		body: "Hindi and English mixed in one sentence, Telugu, or English. Amounts in lakh and crore, the way you say them.",
	},
	{
		icon: IconShield,
		title: "You decide.",
		body: "Nothing is saved until it reads the change back and you say “haan”. It never submits a bid on a portal.",
	},
];

const STEPS = [
	{
		title: "A buyer publishes a tender",
		body: "Departments and PSUs publish on GeM, CPPP and state portals, with a value, an EMD and a last date.",
		say: "Sample tenders from APTS, TGTS, GeM and CPPP.",
	},
	{
		title: "Find the ones that fit",
		body: "Each tender is scored against what you do, your value range, your EMD limit and the days left.",
		say: "“Naye tender batao.” “Doosra wala match kyun hai?”",
	},
	{
		title: "Check eligibility",
		body: "Turnover, experience and OEM letters are checked against your documents. A gap comes with what closes it.",
		say: "“Kya hum eligible hain?”",
	},
	{
		title: "Decide Go or No-Go",
		body: "You decide, with a reason. Then the bid is prepared.",
		say: "“Is mein Go karo, margin achha hai.”",
	},
	{
		title: "Track to the result",
		body: "You submit on the portal yourself, then follow the result and the EMD coming back.",
		say: "“GHMC wala mil gaya, 42 lakh.”",
	},
];

const SENTENCES: Array<{ lang: string; label: string; lines: string[] }> = [
	{
		lang: "hi",
		label: "हिंदी + English",
		lines: [
			"Aaj ka bid haal batao.",
			"Doosra wala match kyun hai?",
			"GHMC wale ki EMD kitni hai?",
			"Is mein Go karo, margin achha hai.",
		],
	},
	{
		lang: "te",
		label: "తెలుగు",
		lines: [
			"ఈ రోజు బిడ్ సమాచారం చెప్పు.",
			"కొత్త టెండర్లు చెప్పు.",
			"రెండోది ఎందుకు సరిపోతుంది?",
			"మనం అర్హులమా?",
		],
	},
	{
		lang: "en",
		label: "English",
		lines: [
			"What's today's bid update?",
			"Why is the second one a match?",
			"Only ones closing this week.",
			"Are we eligible?",
		],
	},
];

/** The roadmap, kept apart from what works today so nothing looks built that is not. */
const NEXT = [
	{
		title: "Live tenders from the portals",
		body: "GeM, CPPP and state portals checked every morning, in place of today's sample tenders.",
	},
	{
		title: "Connected to the bid platform",
		body: "Your bids, documents and team in one place, with BidByVoice as its voice.",
	},
	{
		title: "Bid papers by voice",
		body: "The document checklist, covering letter and price schedule, prepared as you speak.",
	},
];

const WORDS = [
	{
		term: "Tender",
		body: "A buyer's public request for bids: what they need, the rules, the last date.",
	},
	{
		term: "EMD",
		body: "Earnest Money Deposit, lodged with your bid and returned after the result.",
	},
	{
		term: "Corrigendum",
		body: "A change to a published tender, often a new last date.",
	},
	{
		term: "Match %",
		body: "How well a tender fits your profile. Matched is 70 and above, Related 40 to 69, Low under 40.",
	},
];

function Section({
	id,
	eyebrow,
	title,
	children,
	tint,
}: {
	id?: string;
	eyebrow?: string;
	title: string;
	children: React.ReactNode;
	tint?: boolean;
}) {
	return (
		<section
			id={id}
			className={tint ? "scroll-mt-14 bg-surface" : "scroll-mt-14"}
		>
			<div className="mx-auto max-w-5xl px-5 py-20 sm:px-6 md:py-28">
				<Reveal className="mx-auto max-w-2xl text-center">
					{eyebrow && (
						<p className="text-[15px] font-medium text-muted">{eyebrow}</p>
					)}
					<h2 className="mt-1 text-[32px] font-semibold leading-tight sm:text-[40px]">
						{title}
					</h2>
				</Reveal>
				{children}
			</div>
		</section>
	);
}

export default function Home() {
	return (
		<div className="min-h-dvh bg-background">
			<header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-xl">
				<div className="mx-auto flex h-12 max-w-5xl items-center gap-6 px-5 sm:px-6">
					<Brand />
					<nav aria-label="Sections" className="hidden md:block">
						<ul className="flex gap-6 text-[13px] text-muted">
							{LINKS.map((l) => (
								<li key={l.href}>
									<a href={l.href} className="hover:text-ink">
										{l.label}
									</a>
								</li>
							))}
						</ul>
					</nav>
					<div className="ml-auto flex items-center gap-1">
						<ThemeToggle />
						<ButtonLink href="/talk" variant="primary" size="sm">
							Start without login
						</ButtonLink>
					</div>
				</div>
			</header>

			<main>
				{/* Hero */}
				<section className="px-5 pb-20 pt-16 text-center sm:px-6 md:pb-28 md:pt-24">
					<Reveal className="mx-auto max-w-3xl">
						<p className="text-[17px] font-medium text-voice">BidByVoice</p>
						<h1 className="mt-2 text-[40px] font-semibold leading-[1.08] sm:text-[56px] lg:text-[64px]">
							Find government tenders by speaking.
						</h1>
						<p className="mx-auto mt-5 max-w-xl text-[19px] leading-relaxed text-muted">
							Hear today's matches, check eligibility and decide Go or No-Go, in
							Hindi, Telugu or English. Made for small firms that sell to
							government.
						</p>
						<div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
							<ButtonLink href="/talk" variant="primary" size="lg">
								<IconMic className="size-4" />
								Start without login
							</ButtonLink>
							<a
								href="#how"
								className="inline-flex items-center gap-0.5 text-[17px] text-voice hover:underline"
							>
								How it works
								<IconChevronRight className="size-4" />
							</a>
						</div>
						<p className="mt-5 text-[13px] text-muted">
							No account. Works in Chrome and Edge. Runs on sample tenders.
						</p>
					</Reveal>
					<Reveal delay={0.08} className="mx-auto mt-14 max-w-md md:mt-20">
						<VoiceDemo />
					</Reveal>
				</section>

				<Section
					id="inside"
					eyebrow="Inside BidByVoice"
					title="Your tender desk, run by voice."
					tint
				>
					<Showcase />
				</Section>

				<Section
					id="voice"
					eyebrow="Why voice"
					title="Bid work that waits on you, done by speaking."
				>
					<div className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
						{REASONS.map((r, i) => (
							<Reveal
								key={r.title}
								delay={i * 0.05}
								className="text-center md:text-left"
							>
								<r.icon className="mx-auto size-7 text-voice md:mx-0" />
								<h3 className="mt-4 text-[19px] font-semibold">{r.title}</h3>
								<p className="mt-2 text-[15px] leading-relaxed text-muted">
									{r.body}
								</p>
							</Reveal>
						))}
					</div>
				</Section>

				<Section
					id="how"
					eyebrow="How a government tender works"
					title="Five steps, from the portal to the result."
					tint
				>
					<Reveal className="mx-auto mt-14 max-w-3xl">
						<ol className="divide-y divide-border border-y border-border">
							{STEPS.map((s, i) => (
								<li
									key={s.title}
									className="grid gap-x-6 gap-y-1 py-6 sm:grid-cols-[2.5rem_1fr]"
								>
									<span className="text-[28px] font-semibold leading-none text-muted/70 tabular-nums">
										{i + 1}
									</span>
									<div>
										<h3 className="text-[19px] font-semibold">{s.title}</h3>
										<p className="mt-1 text-[15px] leading-relaxed text-muted">
											{s.body}
										</p>
										<p className="mt-2 text-[15px] text-voice">{s.say}</p>
									</div>
								</li>
							))}
						</ol>
					</Reveal>
				</Section>

				<Section
					id="languages"
					eyebrow="What you can say"
					title="Speak the way you already talk about bids."
				>
					<div className="mt-14 grid gap-4 md:grid-cols-3">
						{SENTENCES.map((g, i) => (
							<Reveal
								key={g.lang}
								delay={i * 0.05}
								className="rounded-3xl bg-surface p-7"
							>
								<h3
									className="text-[13px] font-medium text-muted"
									lang={g.lang}
								>
									{g.label}
								</h3>
								<ul
									className="mt-4 space-y-3 text-[17px] leading-snug"
									lang={g.lang}
								>
									{g.lines.map((line) => (
										<li key={line}>“{line}”</li>
									))}
								</ul>
							</Reveal>
						))}
					</div>
				</Section>

				<Section eyebrow="Coming next" title="What we are building next." tint>
					<div className="mt-12 grid gap-4 md:grid-cols-3">
						{NEXT.map((n, i) => (
							<Reveal
								key={n.title}
								delay={i * 0.05}
								className="rounded-3xl border border-dashed border-border bg-background p-6"
							>
								<span className="inline-block rounded-full bg-fill px-2.5 py-0.5 text-[12px] font-medium text-muted">
									Coming next
								</span>
								<h3 className="mt-3 text-[17px] font-semibold">{n.title}</h3>
								<p className="mt-1.5 text-[15px] leading-relaxed text-muted">
									{n.body}
								</p>
							</Reveal>
						))}
					</div>
				</Section>

				<Section title="Words to know.">
					<Reveal className="mx-auto mt-12 max-w-3xl">
						<dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
							{WORDS.map((w) => (
								<div key={w.term}>
									<dt className="text-[17px] font-semibold">{w.term}</dt>
									<dd className="mt-1 text-[15px] leading-relaxed text-muted">
										{w.body}
									</dd>
								</div>
							))}
						</dl>
					</Reveal>
				</Section>

				{/* Closing call */}
				<section className="bg-surface px-5 py-20 text-center sm:px-6 md:py-28">
					<Reveal className="mx-auto max-w-xl">
						<h2 className="text-[32px] font-semibold leading-tight sm:text-[40px]">
							Try it in one minute.
						</h2>
						<p className="mt-4 text-[17px] leading-relaxed text-muted">
							Open Talk, allow the microphone, and say “Aaj ka bid haal batao”.
						</p>
						<ButtonLink
							href="/talk"
							variant="primary"
							size="lg"
							className="mt-8"
						>
							<IconMic className="size-4" />
							Start without login
						</ButtonLink>
					</Reveal>
				</section>
			</main>

			<footer className="border-t border-border">
				<div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 py-6 text-[12px] text-muted sm:flex-row sm:items-center sm:px-6">
					<p>
						BidByVoice · A voice-first prototype for the India Runs on Voice
						hackathon.
					</p>
					<p className="sm:ml-auto">
						Free browser voice by default, paid voices optional. Only the text
						is kept, in this browser; never audio.{" "}
						<Link href="/talk" className="text-voice hover:underline">
							Open Talk
						</Link>
					</p>
				</div>
			</footer>
		</div>
	);
}
