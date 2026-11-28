// Small shared UI pieces: class joiner, buttons, badges, cards. All colours come from theme tokens.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...parts: Array<string | false | null | undefined>) {
	return parts.filter(Boolean).join(" ");
}

type Variant = "primary" | "voice" | "outline" | "ghost";
type Size = "sm" | "md" | "lg";

// Classic, quiet buttons: a filled accent for the one main action, a grey fill for the rest.
const VARIANT: Record<Variant, string> = {
	primary: "bg-primary text-primary-fg hover:brightness-[1.08]",
	voice: "bg-voice-solid text-white hover:brightness-[1.08]",
	outline: "bg-fill text-ink hover:brightness-[0.97] dark:hover:brightness-125",
	ghost: "text-voice hover:bg-fill",
};

const SIZE: Record<Size, string> = {
	sm: "h-8 px-3.5 text-[13px] gap-1.5",
	md: "h-9 px-4 text-sm gap-1.5",
	lg: "h-11 px-6 text-[15px] gap-2",
};

export function buttonClass(variant: Variant = "outline", size: Size = "md") {
	return cx(
		"inline-flex items-center justify-center rounded-full font-medium transition-[background-color,filter,transform] duration-150 active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap",
		VARIANT[variant],
		SIZE[size],
	);
}

export function Button({
	variant,
	size,
	className,
	type = "button",
	...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
	return (
		<button
			type={type}
			className={cx(buttonClass(variant, size), className)}
			{...props}
		/>
	);
}

export function ButtonLink({
	variant,
	size,
	className,
	...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
	return (
		<Link className={cx(buttonClass(variant, size), className)} {...props} />
	);
}

export type Tone = "green" | "amber" | "neutral" | "red" | "violet" | "blue";

const TONE: Record<Tone, string> = {
	green: "bg-success-soft text-success",
	amber: "bg-warn-soft text-warn",
	neutral: "bg-neutral-soft text-muted",
	red: "bg-danger-soft text-danger",
	violet: "bg-voice-soft text-voice",
	blue: "bg-neutral-soft text-primary dark:text-focus",
};

export function Badge({
	tone = "neutral",
	children,
	className,
}: {
	tone?: Tone;
	children: ReactNode;
	className?: string;
}) {
	return (
		<span
			className={cx(
				"inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap",
				TONE[tone],
				className,
			)}
		>
			{children}
		</span>
	);
}

export function Card({
	className,
	...props
}: ComponentProps<"section"> & { className?: string }) {
	return (
		<section
			className={cx(
				"rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08]",
				className,
			)}
			{...props}
		/>
	);
}
