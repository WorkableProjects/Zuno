/**
 * Seven sticky notes left by whoever had the room before the player.
 * Read in order, they tell one small dry story with an ending. Each sits at a different scale.
 */
import type { NoteDef } from "../types";

export const NOTES: readonly NoteDef[] = [
  {
    id: "note-01",
    scale: "bench",
    text:
      "I started on this desk with one machine and a bad power supply. " +
      "The spare supply is in the bottom drawer. " +
      "It works if you do not ask much of it."
  },
  {
    id: "note-02",
    scale: "rack",
    text:
      "The rack came next. " +
      "I labeled every cable because I knew I would forget. " +
      "I was right. " +
      "The labels are still there, mostly."
  },
  {
    id: "note-03",
    scale: "aisle",
    text:
      "I closed in the aisle so the cold air would stay put. " +
      "The door sticks in summer. " +
      "Kick it once, not twice. " +
      "The second kick costs a hinge."
  },
  {
    id: "note-04",
    scale: "hall",
    text:
      "I built the hall for a customer who never signed. " +
      "The cooling works. " +
      "The quiet is free. " +
      "If the hall sounds empty, that is because it is."
  },
  {
    id: "note-05",
    scale: "building",
    text:
      "The power company knows my name. " +
      "Avoid the breaker panel on stormy nights, and do not run the heater with the racks. " +
      "I fixed the heater."
  },
  {
    id: "note-06",
    scale: "campus",
    text:
      "I sold the campus and kept one chair. " +
      "The new owners kept the racks and returned the chairs. " +
      "I did not ask what happened to the kettle."
  },
  {
    id: "note-07",
    scale: "region",
    text:
      "I am back at a small desk with one machine. " +
      "It hums, the kettle works, and I am done expanding. " +
      "The door is unlocked. " +
      "Try not to repeat my mistakes. " +
      "Most of them are in the bottom drawer."
  }
];
