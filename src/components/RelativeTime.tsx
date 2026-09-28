import { useHydrated } from "@tanstack/react-router";

const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
	["day", 86_400_000],
	["hour", 3_600_000],
	["minute", 60_000],
];

const format = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" });

/** "in 3 days", rendered only after hydration so server and client agree. */
export function RelativeTime(props: { date: Date }) {
	const hydrated = useHydrated();
	if (!hydrated) return <span>…</span>;
	const diff = props.date.getTime() - Date.now();
	if (diff <= 0) return <span>now</span>;
	const [unit, ms] =
		UNITS.find(([, size]) => Math.abs(diff) >= size) ?? UNITS[UNITS.length - 1];
	return <span>{format.format(Math.round(diff / ms), unit)}</span>;
}
