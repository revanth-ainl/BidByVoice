"use client";
// Lifts a block gently into place as it scrolls into view. The content is always visible (never hidden
// waiting for JavaScript); only the position moves. Off when the user asks for reduced motion.
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

export function Reveal({
	children,
	delay = 0,
	className,
}: {
	children: ReactNode;
	delay?: number;
	className?: string;
}) {
	const reduce = useReducedMotion();
	if (reduce) return <div className={className}>{children}</div>;
	return (
		<motion.div
			className={className}
			initial={{ y: 14 }}
			whileInView={{ y: 0 }}
			viewport={{ once: true, margin: "-60px" }}
			transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay }}
		>
			{children}
		</motion.div>
	);
}
