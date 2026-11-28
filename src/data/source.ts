// The one "does the job" slot (task 27). This build fills it with the built-in sample data, kept in the
// browser (src/state/store.ts). A later build fills the same slot with the bid platform's web API; the
// field and status names already match it, so that is a mapping, not a redesign.
//
// Settings (all optional; .env.example lists them):
//   BID_PLATFORM_URL        the bid platform's address
//   BID_PLATFORM_TOKEN      a session token for it
//   BID_PLATFORM_WORKSPACE  the organisation to work in

export type Connection = {
	/** Where tenders come from in this build. */
	source: "sample";
	/** Whether all bid platform settings are present. */
	configured: boolean;
	/** Whether a live connection is in use (not in this build). */
	connected: false;
	message: string;
};

/** Read on the server only: settings never reach the browser. */
export function connectionStatus(
	env: NodeJS.ProcessEnv = process.env,
): Connection {
	const configured = Boolean(
		env.BID_PLATFORM_URL &&
			env.BID_PLATFORM_TOKEN &&
			env.BID_PLATFORM_WORKSPACE,
	);
	return {
		source: "sample",
		configured,
		connected: false,
		message: configured
			? "Bid platform settings found; this prototype still uses sample data."
			: "Bid platform not connected; using sample data.",
	};
}
