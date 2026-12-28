/** So long after the last press a level is sent, so that five presses are one change. */
export const SEND_AFTER = 600;

/**
 * Sends the level an adult pressed (B239), once they stop pressing. One call after another: a slow answer to an older
 * press never wins over a newer one. `done` is called when nothing is left to send, or with the error; after an error
 * whatever still waited is dropped, because it was pressed on top of a level that was not saved.
 */
export function levelSender(send: (level: number | null) => Promise<unknown>, done: (error?: unknown) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let waiting: { level: number | null } | null = null;
  let line: Promise<void> = Promise.resolve();
  let last = 0;
  const flush = () => {
    clearTimeout(timer);
    if (!waiting) return;
    const { level } = waiting;
    const mine = ++last;
    waiting = null;
    line = line
      .then(() => send(level))
      .then(
        () => {
          if (mine === last && !waiting) done();
        },
        (error: unknown) => {
          clearTimeout(timer);
          waiting = null;
          done(error ?? new Error("not saved"));
        },
      );
  };
  return {
    press(level: number | null) {
      waiting = { level };
      clearTimeout(timer);
      timer = setTimeout(flush, SEND_AFTER);
    },
    /** Now, for leaving the page: what was pressed is still saved. */
    flush,
  };
}
