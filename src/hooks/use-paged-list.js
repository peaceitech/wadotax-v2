import { useRequest } from "./use-request";

/*
 * One page of a list from a service, with the previous and next pages.
 * `pages` is kept by the caller, beside the search and filters:
 *   { queryKey, cursors }  the cursors so far; another query starts again
 */
export function usePagedList(load, query, { pages, setPages, revision }) {
  const queryKey = JSON.stringify(query);
  const cursors = pages?.queryKey === queryKey ? pages.cursors : [null];
  const cursor = cursors.at(-1);
  // Kept with the items, so the range always describes what is on screen.
  const first = (cursors.length - 1) * query.limit + 1;
  const { status, data, error, reload } = useRequest(
    async (signal) => ({
      ...(await load({ ...query, cursor }, { signal })),
      first,
    }),
    `${queryKey} ${cursor} ${revision}`,
    { keepPrevious: true },
  );
  const updating = status === "loading" && Boolean(data);
  const show = (next) => setPages({ queryKey, cursors: next });
  return {
    data,
    error,
    reload,
    updating,
    pager: {
      data,
      onPrevious:
        cursors.length > 1 && !updating
          ? () => show(cursors.slice(0, -1))
          : null,
      onNext:
        data?.nextCursor && !updating
          ? () => show([...cursors, data.nextCursor])
          : null,
    },
  };
}
