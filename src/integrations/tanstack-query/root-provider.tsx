import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { QueryClient } from "@tanstack/react-query";
import { persistQueryClient } from "@tanstack/react-query-persist-client";
import { recordPassageOutcome } from "#/api/session.functions";

/** Mutations with this key survive going offline and closing the app. */
export const RECORD_PASSAGE = ["record-passage"] as const;

export type RecordPassageVariables = Parameters<
	typeof recordPassageOutcome
>[0]["data"];

export function getContext() {
	const queryClient = new QueryClient();

	queryClient.setMutationDefaults(RECORD_PASSAGE, {
		mutationFn: (data: RecordPassageVariables) =>
			recordPassageOutcome({ data }),
		networkMode: "offlineFirst",
		retry: 10,
		retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 60_000),
		onSettled: () => queryClient.invalidateQueries({ queryKey: ["home"] }),
	});

	if (typeof window !== "undefined") {
		const [, restored] = persistQueryClient({
			queryClient,
			persister: createSyncStoragePersister({ storage: window.localStorage }),
			// Only unsent results are worth keeping; everything else refetches.
			dehydrateOptions: { shouldDehydrateQuery: () => false },
		});
		restored.then(() => queryClient.resumePausedMutations());
	}

	return { queryClient };
}
