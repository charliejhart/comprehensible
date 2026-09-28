import { Link } from "@tanstack/react-router";

const NAV = [
	{ to: "/", label: "Read" },
	{ to: "/words", label: "Words" },
	{ to: "/insights", label: "Insights" },
] as const;

export function Page(props: { title?: string; children: React.ReactNode }) {
	return (
		<div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)]">
			<nav className="flex items-center gap-5 py-3 text-sm font-medium text-muted">
				<span className="mr-auto font-reading text-lg font-semibold text-ink">
					Leer
				</span>
				{NAV.map((item) => (
					<Link
						key={item.to}
						to={item.to}
						activeOptions={{ exact: true }}
						activeProps={{ className: "text-accent" }}
					>
						{item.label}
					</Link>
				))}
			</nav>
			{props.title && (
				<h1 className="mt-6 mb-4 font-reading text-3xl font-semibold">
					{props.title}
				</h1>
			)}
			{props.children}
		</div>
	);
}

export function Card(props: { children: React.ReactNode; className?: string }) {
	return (
		<div
			className={`rounded-2xl border border-line bg-card p-5 ${props.className ?? ""}`}
		>
			{props.children}
		</div>
	);
}

/** Shared by buttons and links that act as the screen's main action. */
export const primaryAction =
	"block w-full rounded-xl bg-accent px-5 py-3.5 text-center text-base font-semibold text-white transition active:scale-[0.99] disabled:opacity-50";

export function PrimaryButton(
	props: React.ButtonHTMLAttributes<HTMLButtonElement>,
) {
	return (
		<button
			type="button"
			{...props}
			className={`${primaryAction} ${props.className ?? ""}`}
		/>
	);
}
