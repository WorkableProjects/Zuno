import { expect, it, vi } from "vitest";
import { again } from "../src/lib/again";

it("tries a part of the app again before it gives up, and gives up only once", async () => {
  const quit = vi.fn();
  let n = 0;
  expect(await again(async () => { if (++n < 3) throw new Error("Importing a module script failed."); return "here"; }, [1, 1], quit)).toBe("here");
  expect([n, quit.mock.calls.length]).toEqual([3, 0]);
  const never = vi.fn(async () => { throw new Error("gone"); });
  await expect(again(never, [1, 1], quit)).rejects.toThrow("gone");
  expect([never.mock.calls.length, quit.mock.calls.length]).toEqual([3, 1]);
});
