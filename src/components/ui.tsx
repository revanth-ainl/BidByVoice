// Small shared UI pieces: class joiner, buttons, badges, cards. All colours come from theme tokens.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...parts: Array<string | false | null | undefined>) {
	return parts.filter(Boolean).join(" ");
}

type Variant = "primary" | "voice" | "outline" | "ghost";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<Variant, string> = {
	primary: "bg-primary text-primary-fg hover:brightness-110 shadow-sm",
	voice: "bg-voice-solid text-white hover:brightness-110 shadow-sm",
	outline: "border border-border bg-card text-ink hover:bg-surface",
	ghost: "text-ink hover:bg-surface",
};

const SIZE: Record<Size, string> = {
	sm: "h-8 px-3 text-sm gap-1.5",
	md: "h-10 px-4 text-sm gap-2",
	lg: "h-12 px-6 text-base gap-2",
};

export function buttonClass(variant: Variant = "outline", size: Size = "md") {
	return cx(
		"inline-flex items-center justify-center rounded-xl font-medium transition-[background-color,filter,transform] active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap",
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
				"inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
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
				"rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(11,18,32,0.04)]",
				className,
			)}
			{...props}
		/>
	);
}
