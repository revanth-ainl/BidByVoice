// The homepage. No sign-in anywhere: "Start without login" opens Talk directly.
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { Reveal } from "@/components/home/Reveal";
import { VoiceDemo } from "@/components/home/VoiceDemo";
import {
	IconArrowRight,
	IconCheck,
	IconGlobe,
	IconMic,
	IconShield,
	IconSpeaker,
} from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Badge, ButtonLink, Card } from "@/components/ui";

const LINKS = [
	{ href: "#voice", label: "Why voice" },
	{ href: "#how", label: "How tenders work" },
	{ href: "#languages", label: "Languages" },
];

const REASONS = [
	{
		icon: IconMic,
		title: "Your hands are busy",
		body: "You are on a site, in a supplier's office or on the road. Tender deadlines don't wait for you to reach a laptop. Turn on Hands-free and it listens after every answer, so you never touch or look at the screen.",
	},
	{
		icon: IconGlobe,
		title: "In the language you think in",
		body: "Speak Hindi and English mixed in one sentence, or Telugu, or English. Amounts in lakh and crore, the way you say them.",
	},
	{
		icon: IconShield,
		title: "You stay in charge",
		body: 'Nothing is kept, set aside or decided until it reads it back and you say "haan". It never submits a bid on a portal.',
	},
];

const STEPS = [
	{
		title: "A buyer publishes a tender",
		body: "Government departments and PSUs publish tenders on portals such as GeM, CPPP and the state e-procurement portals, with a value, an EMD and a last date.",
		today: "Sample tenders from APTS, TGTS, GeM and CPPP.",
		state: "today" as const,
	},
	{
		title: "Find the ones that fit your company",
		body: "Hundreds appear every week. Each one is scored against what your company does, your value range, your EMD limit and the days left.",
		today:
			"Hear today's matches, ask why one matched, narrow the list, keep or set aside.",
		state: "today" as const,
	},
	{
		title: "Check eligibility",
		body: "Turnover, experience certificates, OEM letters: every criterion in the tender is checked against your documents. A gap is something to fix, not a dead end.",
		today: '"Kya hum eligible hain?" with each gap and what closes it.',
		state: "today" as const,
	},
	{
		title: "Decide Go or No-Go, then prepare",
		body: "A person decides, with a reason. Then the bid is prepared: technical documents, OEM quotes, the price.",
		today: '"Is mein Go karo, margin achha hai." Saved after your "haan".',
		state: "today" as const,
	},
	{
		title: "Submit, then track to the result",
		body: "You submit on the portal yourself. Then you follow the evaluation, the result, and the EMD coming back.",
		today:
			'"GHMC wala mil gaya, 42 lakh." Also running bids, deadlines and EMDs due back.',
		state: "today" as const,
	},
];

const SENTENCES: Array<{ lang: string; label: string; lines: string[] }> = [
	{
		lang: "hi",
		label: "हिंदी + English",
		lines: [
			"Aaj ka bid haal batao.",
			"Naye tender batao.",
			"Doosra wala match kyun hai?",
			"GHMC wale ki EMD kitni hai?",
			"Kya hum eligible hain?",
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
			"దీన్ని ఉంచు.",
			"మనం అర్హులమా?",
		],
	},
	{
		lang: "en",
		label: "English",
		lines: [
			"What's today's bid update?",
			"Read the new tenders.",
			"Why is the second one a match?",
			"Only ones closing this week.",
			"Are we eligible?",
		],
	},
];

const WORDS = [
	{
		term: "Tender",
		body: "A buyer's public request for bids: what they need, the rules, the last date.",
	},
	{
		term: "EMD",
		body: "Earnest Money Deposit. Money you lodge with your bid; it comes back after the result.",
	},
	{
		term: "Corrigendum",
		body: "A change to a published tender, often a new last date or a changed criterion.",
	},
	{
		term: "Match %",
		body: "How well a tender fits your company profile, worked out check by check.",
	},
	{
		term: "Matched · Related · Low",
		body: "Bands by match %: 70 and above, 40 to 69, and under 40.",
	},
	{
		term: "GeM",
		body: "Government e-Marketplace, the national portal for government buying.",
	},
];

export default function Home() {
	return (
		<div className="min-h-dvh bg-background">
			<header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
				<div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
					<Brand />
					<nav aria-label="Sections" className="hidden md:block">
						<ul className="flex gap-6 text-sm text-muted">
							{LINKS.map((l) => (
								<li key={l.href}>
									<a href={l.href} className="hover:text-ink">
										{l.label}
									</a>
								</li>
							))}
						</ul>
					</nav>
					<div className="ml-auto flex items-center gap-1 sm:gap-2">
						<ThemeToggle />
						<ButtonLink href="/talk" variant="voice" size="md">
							<IconMic className="size-4" />
							Start without login
						</ButtonLink>
					</div>
				</div>
			</header>

			<main>
				{/* Hero */}
				<section className="relative overflow-hidden">
					<div
						aria-hidden
						className="pointer-events-none absolute -top-40 left-1/2 h-[36rem] w-[60rem] -translate-x-1/2 rounded-full bg-voice-solid/10 blur-3xl"
					/>
					<div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.05fr_1fr]">
						<Reveal>
							<Badge tone="violet" className="px-3 py-1 text-sm">
								<IconSpeaker className="size-4" /> Voice-first · No login
							</Badge>
							<h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
								Find government tenders{" "}
								<span className="text-voice">by speaking.</span>
							</h1>
							<p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
								For owners and bid heads of small firms who sell to government
								and spend the day on the road. Hear today's matched tenders,
								check eligibility, decide Go or No-Go and track results, in
								Hindi, Telugu or English.
							</p>
							<div className="mt-8 flex flex-wrap items-center gap-3">
								<ButtonLink href="/talk" variant="voice" size="lg">
									<IconMic className="size-5" />
									Start without login
								</ButtonLink>
								<ButtonLink href="#how" variant="outline" size="lg">
									How tenders work
									<IconArrowRight className="size-4" />
								</ButtonLink>
							</div>
							<ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
								{[
									"No account, no setup",
									"Works in Chrome and Edge",
									'Every change needs your "haan"',
								].map((t) => (
									<li key={t} className="flex items-center gap-1.5">
										<IconCheck className="size-4 text-success" />
										{t}
									</li>
								))}
							</ul>
						</Reveal>
						<Reveal delay={0.1}>
							<VoiceDemo />
						</Reveal>
					</div>
				</section>

				{/* Why voice */}
				<section
					id="voice"
					className="scroll-mt-20 border-t border-border bg-surface"
				>
					<div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
						<Reveal>
							<p className="text-sm font-semibold uppercase tracking-wider text-voice">
								Why voice
							</p>
							<h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
								The bid work that waits on you, done by speaking.
							</h2>
							<p className="mt-4 max-w-2xl text-muted">
								Tenders close on fixed dates. The person who decides is rarely
								at a desk. BidByVoice reads you what needs you and takes your
								answer by voice, so nothing waits until evening.
							</p>
						</Reveal>
						<div className="mt-10 grid gap-4 md:grid-cols-3">
							{REASONS.map((r, i) => (
								<Reveal key={r.title} delay={i * 0.06}>
									<Card className="h-full p-6">
										<span className="grid size-11 place-items-center rounded-xl bg-voice-soft text-voice">
											<r.icon className="size-5" />
										</span>
										<h3 className="mt-4 text-lg font-semibold">{r.title}</h3>
										<p className="mt-2 text-sm leading-relaxed text-muted">
											{r.body}
										</p>
									</Card>
								</Reveal>
							))}
						</div>
					</div>
				</section>

				{/* How a tender works */}
				<section id="how" className="scroll-mt-20 border-t border-border">
					<div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
						<Reveal>
							<p className="text-sm font-semibold uppercase tracking-wider text-voice">
								How a government tender works
							</p>
							<h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
								Five steps from a portal to the result.
							</h2>
							<p className="mt-4 max-w-2xl text-muted">
								Every step can be done by voice in this prototype, on sample
								tenders.
							</p>
						</Reveal>
						<ol className="mt-12 space-y-4">
							{STEPS.map((s, i) => (
								<Reveal key={s.title} delay={i * 0.04}>
									<li className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-[3rem_1fr_minmax(0,18rem)] sm:items-start sm:p-6">
										<span
											className={
												s.state === "today"
													? "grid size-10 place-items-center rounded-full bg-voice-solid font-semibold text-white"
													: "grid size-10 place-items-center rounded-full border border-border font-semibold text-muted"
											}
										>
											{i + 1}
										</span>
										<div>
											<h3 className="font-semibold">{s.title}</h3>
											<p className="mt-1.5 text-sm leading-relaxed text-muted">
												{s.body}
											</p>
										</div>
										<div className="rounded-xl bg-surface p-3.5 text-sm">
											<Badge tone={s.state === "today" ? "green" : "neutral"}>
												{s.state === "today" ? "By voice today" : "Coming next"}
											</Badge>
											<p className="mt-2 leading-relaxed">{s.today}</p>
										</div>
									</li>
								</Reveal>
							))}
						</ol>
					</div>
				</section>

				{/* Languages and what to say */}
				<section
					id="languages"
					className="scroll-mt-20 border-t border-border bg-surface"
				>
					<div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
						<Reveal>
							<p className="text-sm font-semibold uppercase tracking-wider text-voice">
								What you can say
							</p>
							<h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
								Speak the way you already talk about bids.
							</h2>
						</Reveal>
						<div className="mt-10 grid gap-4 md:grid-cols-3">
							{SENTENCES.map((g, i) => (
								<Reveal key={g.lang} delay={i * 0.06}>
									<Card className="h-full p-6">
										<h3 className="font-semibold" lang={g.lang}>
											{g.label}
										</h3>
										<ul className="mt-4 space-y-2" lang={g.lang}>
											{g.lines.map((line) => (
												<li
													key={line}
													className="rounded-xl border border-border bg-surface px-3 py-2 text-sm"
												>
													“{line}”
												</li>
											))}
										</ul>
									</Card>
								</Reveal>
							))}
						</div>
					</div>
				</section>

				{/* Words to know */}
				<section className="border-t border-border">
					<div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
						<Reveal>
							<h2 className="text-3xl font-semibold tracking-tight">
								Words to know
							</h2>
						</Reveal>
						<dl className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{WORDS.map((w) => (
								<div
									key={w.term}
									className="rounded-2xl border border-border bg-card p-5"
								>
									<dt className="font-semibold">{w.term}</dt>
									<dd className="mt-1.5 text-sm leading-relaxed text-muted">
										{w.body}
									</dd>
								</div>
							))}
						</dl>
					</div>
				</section>

				{/* Trust and closing call */}
				<section className="border-t border-border bg-surface">
					<div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2">
						<Reveal>
							<h2 className="text-3xl font-semibold tracking-tight">
								Built so you stay in charge
							</h2>
							<ul className="mt-6 space-y-3 text-sm leading-relaxed">
								{[
									'Every change is read back and saved only after your spoken "haan".',
									"It never submits a bid on a portal. It records what you did.",
									"If it isn't sure what you said, it asks again instead of guessing.",
									"This prototype runs on sample tenders. Your changes stay in this browser.",
									"Your browser's speech service turns speech into text; BidByVoice keeps only the text.",
								].map((t) => (
									<li key={t} className="flex gap-2.5">
										<IconCheck className="mt-0.5 size-4 shrink-0 text-success" />
										<span>{t}</span>
									</li>
								))}
							</ul>
						</Reveal>
						<Reveal delay={0.08}>
							<Card className="p-8">
								<h3 className="text-2xl font-semibold tracking-tight">
									Try it in one minute
								</h3>
								<ol className="mt-4 space-y-2 text-sm text-muted">
									<li>1. Press “Start without login”.</li>
									<li>2. Allow the microphone in Chrome or Edge.</li>
									<li>3. Tap the mic and say “Aaj ka bid haal batao”.</li>
								</ol>
								<ButtonLink
									href="/talk"
									variant="voice"
									size="lg"
									className="mt-6 w-full sm:w-auto"
								>
									<IconMic className="size-5" />
									Start without login
								</ButtonLink>
							</Card>
						</Reveal>
					</div>
				</section>
			</main>

			<footer className="border-t border-border">
				<div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:px-6">
					<Brand />
					<p className="sm:ml-auto">
						A voice-first prototype for the India Runs on Voice hackathon.
					</p>
					<Link href="/talk" className="text-voice hover:underline">
						Start without login
					</Link>
				</div>
			</footer>
		</div>
	);
}
