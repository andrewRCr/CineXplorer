import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { getAuthTokens, getTokenExpiration } from "@/utilities/tokenUtils";
import { movieDetailQuery, readMovieDetail } from "./queries";
import { queryClient } from "./queryClient";
import { isSignInShown } from "./session";

export function createEarlyMovieDetail(client: QueryClient) {
    let restingFilm: number | undefined;
    let reading = false;

    async function readRestingFilm() {
        const film = restingFilm;
        if (film === undefined || reading || !onlineManager.isOnline()) return;
        const { queryKey } = movieDetailQuery(film);
        const state = client.getQueryState(queryKey);
        if (state && (state.data !== undefined || state.fetchStatus !== "idle"))
            return;
        if (!isSignInShown(client)) return;
        const { access_token } = getAuthTokens();
        const expiration = access_token && getTokenExpiration(access_token);
        if (expiration && expiration.getTime() <= Date.now()) return;

        reading = true;
        const findQuery = () =>
            client.getQueryCache().find({ queryKey, exact: true });
        const hasPage = () => (findQuery()?.getObserversCount() ?? 0) > 0;
        const { retry = false, retryDelay = 0 } =
            client.getDefaultOptions().queries ?? {};
        let earlyRead: ReturnType<typeof readMovieDetail> | undefined;
        const pageFailures = (failureCount: number) =>
            failureCount - (earlyRead ? 1 : 0);

        try {
            await client.fetchQuery({
                queryKey,
                queryFn: (context) => {
                    if (hasPage()) return readMovieDetail(film, context.signal);
                    // reading the signal would let a development remount cancel the early read
                    earlyRead = readMovieDetail(film, "early");
                    return earlyRead;
                },
                retry: (failureCount, error) => {
                    if (!hasPage()) return false;
                    const count = pageFailures(failureCount);
                    if (count < 0) return true;
                    if (typeof retry === "function") return retry(count, error);
                    return typeof retry === "number" ? count < retry : retry;
                },
                retryDelay: (failureCount, error) => {
                    const count = pageFailures(failureCount);
                    if (count < 0) return 0;
                    return typeof retryDelay === "function"
                        ? retryDelay(count, error)
                        : retryDelay;
                },
            });
        } catch (error) {
            const query = findQuery();
            if (query?.getObserversCount() === 0 && query.state.error === error)
                client.removeQueries({ queryKey, exact: true });
        } finally {
            // a user change can reset the query while its early request is still on the wire
            await earlyRead?.catch(() => undefined);
            reading = false;
            if (restingFilm !== film) void readRestingFilm();
        }
    }

    return {
        rest(film: number) {
            if (!Number.isSafeInteger(film) || restingFilm === film) return;
            restingFilm = film;
            void readRestingFilm();
        },
        leave(film: number) {
            if (restingFilm === film) restingFilm = undefined;
        },
    };
}

export const earlyMovieDetail = createEarlyMovieDetail(queryClient);
