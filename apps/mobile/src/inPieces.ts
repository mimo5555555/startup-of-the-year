// Long work in short pieces, with room for pictures and taps between them.

/** `piece` does some of the work until `enough` and says whether all of it is done. Times in ms: before the first piece, between two, and the most one may take. Returns a stop. */
export function inPieces(piece: (enough: () => boolean) => boolean, { start = 600, pause = 30, most = 6 } = {}): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const go = (): void => {
    const end = performance.now() + most;
    if (!piece(() => performance.now() >= end)) timer = setTimeout(go, pause);
  };
  timer = setTimeout(go, start);
  return () => clearTimeout(timer);
}
