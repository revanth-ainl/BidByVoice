// Line icons drawn for BidByVoice (24 × 24, stroke = currentColor). Decorative unless given a title.
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function Svg({ children, ...props }: IconProps) {
	return (
		<svg
			viewBox="0 0 24 24"
			width="1em"
			height="1em"
			fill="none"
			stroke="currentColor"
			strokeWidth={1.8}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			focusable="false"
			{...props}
		>
			{children}
		</svg>
	);
}

export const IconMic = (p: IconProps) => (
	<Svg {...p}>
		<rect x="9" y="3" width="6" height="11" rx="3" />
		<path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7" />
	</Svg>
);

export const IconList = (p: IconProps) => (
	<Svg {...p}>
		<path d="M9 6h11M9 12h11M9 18h11" />
		<circle cx="4.5" cy="6" r="1" />
		<circle cx="4.5" cy="12" r="1" />
		<circle cx="4.5" cy="18" r="1" />
	</Svg>
);

export const IconClock = (p: IconProps) => (
	<Svg {...p}>
		<circle cx="12" cy="12" r="8.5" />
		<path d="M12 7.5V12l3 2" />
	</Svg>
);

export const IconSun = (p: IconProps) => (
	<Svg {...p}>
		<circle cx="12" cy="12" r="4" />
		<path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
	</Svg>
);

export const IconMoon = (p: IconProps) => (
	<Svg {...p}>
		<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
	</Svg>
);

export const IconReset = (p: IconProps) => (
	<Svg {...p}>
		<path d="M4 4v5h5" />
		<path d="M5.5 15a7 7 0 1 0 1.2-7.3L4 9" />
	</Svg>
);

export const IconArrowRight = (p: IconProps) => (
	<Svg {...p}>
		<path d="M5 12h14M13 6l6 6-6 6" />
	</Svg>
);

export const IconCheck = (p: IconProps) => (
	<Svg {...p}>
		<path d="m5 12.5 4.5 4.5L19 7.5" />
	</Svg>
);

export const IconX = (p: IconProps) => (
	<Svg {...p}>
		<path d="M6 6l12 12M18 6 6 18" />
	</Svg>
);

export const IconQuestion = (p: IconProps) => (
	<Svg {...p}>
		<circle cx="12" cy="12" r="8.5" />
		<path d="M9.8 9.5a2.3 2.3 0 1 1 3.2 2.1c-.6.3-1 .8-1 1.5v.4M12 16.8v.2" />
	</Svg>
);

export const IconFlag = (p: IconProps) => (
	<Svg {...p}>
		<path d="M5 21V4M5 4h11l-2 4 2 4H5" />
	</Svg>
);

export const IconFile = (p: IconProps) => (
	<Svg {...p}>
		<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
		<path d="M14 3v5h5M9 13h6M9 17h4" />
	</Svg>
);

export const IconSpeaker = (p: IconProps) => (
	<Svg {...p}>
		<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5Z" />
		<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
	</Svg>
);

export const IconShield = (p: IconProps) => (
	<Svg {...p}>
		<path d="M12 3 5 6v5.5c0 4.3 3 7.7 7 9.5 4-1.8 7-5.2 7-9.5V6Z" />
		<path d="m9 12 2 2 4-4" />
	</Svg>
);

export const IconSearch = (p: IconProps) => (
	<Svg {...p}>
		<circle cx="11" cy="11" r="6.5" />
		<path d="m20 20-4.2-4.2" />
	</Svg>
);

export const IconGlobe = (p: IconProps) => (
	<Svg {...p}>
		<circle cx="12" cy="12" r="8.5" />
		<path d="M3.5 12h17M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5S14.3 18.1 12 20.5C9.7 18.1 8.5 15.3 8.5 12S9.7 5.9 12 3.5Z" />
	</Svg>
);

export const IconStop = (p: IconProps) => (
	<Svg {...p}>
		<rect x="7" y="7" width="10" height="10" rx="2" />
	</Svg>
);

export const IconBolt = (p: IconProps) => (
	<Svg {...p}>
		<path d="M13 3 5 13.5h6L10 21l8-10.5h-6Z" />
	</Svg>
);

export const IconChevronDown = (p: IconProps) => (
	<Svg {...p}>
		<path d="m6 9.5 6 6 6-6" />
	</Svg>
);

export const IconChevronRight = (p: IconProps) => (
	<Svg {...p}>
		<path d="m9.5 6 6 6-6 6" />
	</Svg>
);

export const IconEllipsis = (p: IconProps) => (
	<Svg {...p}>
		<circle cx="6" cy="12" r="1.2" fill="currentColor" stroke="none" />
		<circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
		<circle cx="18" cy="12" r="1.2" fill="currentColor" stroke="none" />
	</Svg>
);

export const IconKeyboard = (p: IconProps) => (
	<Svg {...p}>
		<rect x="3" y="6" width="18" height="12" rx="2.5" />
		<path d="M7 10h.01M10.5 10h.01M14 10h.01M17.5 10h.01M8 14h8" />
	</Svg>
);

export const IconHand = (p: IconProps) => (
	<Svg {...p}>
		<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11m0-5.5V5a1.5 1.5 0 0 1 3 0v6m0-4.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.6a6 6 0 0 1-4.6-2.2L4 14.6a1.6 1.6 0 0 1 2.4-2.1L8 14" />
	</Svg>
);

export const IconHeadphones = (p: IconProps) => (
	<Svg {...p}>
		<path d="M4 15v-3a8 8 0 0 1 16 0v3" />
		<rect x="3.5" y="14" width="4.5" height="6" rx="1.5" />
		<rect x="16" y="14" width="4.5" height="6" rx="1.5" />
	</Svg>
);

export const IconSidebar = (p: IconProps) => (
	<Svg {...p}>
		<rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
		<path d="M14.5 4.5v15" />
	</Svg>
);
