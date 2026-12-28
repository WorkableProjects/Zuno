import { expect, it } from "vitest";
import { headLook, readLook } from "../src/games/gridiron/gmCoachLook";
import STAFF from "../src/games/gridiron/nfl/staff.json";
import { KNOWN_COACHES, realLook } from "../src/games/gridiron/nfl/looks";

it("knows every head coach in the league, and dresses him the same way each time", () => {
  const heads = Object.values(STAFF as unknown as Record<string, Array<[string, number, number]>>).map((x) => x[0][0]);
  expect(heads).toHaveLength(32);
  for (const name of heads) {
    const known = realLook(name)!;
    expect(known, name).toBeTruthy();
    const a = headLook({ seed: 1, userTeam: 99, coachName: "" }, { id: 3, coach: { name, rating: 80, age: 50 } } as never), b = headLook({ seed: 1, userTeam: 99, coachName: "" }, { id: 3, coach: { name, rating: 80, age: 50 } } as never);
    expect(a).toEqual(b);
    for (const [k, v] of Object.entries(known)) expect(a[k as keyof typeof a], `${name} ${k}`).toBe(v);
  }
  expect(KNOWN_COACHES).toHaveLength(32);
  // A save from before there were watches to choose from still opens.
  expect(readLook({ watch: true }, 1)).toMatchObject({ watch: true, watchKind: expect.any(String), wristR: expect.any(String) });
});
