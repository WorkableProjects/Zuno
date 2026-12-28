/**
 * Fetches a part of the app, and does not give up at the first hiccup: a phone that changes networks, or a page that was open while a new
 * version went up and whose files are gone. Two more tries, and after that one fresh start of the page, never more than once in a minute.
 */
const KEY = "zuno.fresh-start";
const freshStart = () => {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 60_000) return;
    sessionStorage.setItem(KEY, String(Date.now()));
    location.reload();
  } catch { /* no storage: a page that might reload for ever is worse than one that stops */ }
};
export async function again<T>(load: () => Promise<T>, waits: readonly number[] = [500, 1500], giveUp: () => void = freshStart): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await load(); } catch (e) {
      if (i >= waits.length) { giveUp(); throw e; }
      await new Promise((done) => setTimeout(done, waits[i]));
    }
  }
}
