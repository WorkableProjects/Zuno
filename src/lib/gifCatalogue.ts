/** Zuno's own GIFs (public/gifs, made by scripts/make-gifs.py): the picker's shelf, in the order it shows them. */
export type Gif = { file: string; label: string; tags: string };
export const GIFS: Gif[] = [
  { file: "thumbs-up", label: "Thumbs up", tags: "yes good ok nice approve" },
  { file: "fire", label: "Fire", tags: "hot lit flame wow" },
  { file: "trophy", label: "Trophy", tags: "win winner champion gold" },
  { file: "heart", label: "Heart", tags: "love like heart" },
  { file: "soccer", label: "Soccer ball", tags: "soccer football ball goal" },
  { file: "basketball", label: "Basketball", tags: "basketball ball hoop" },
  { file: "clap", label: "Clapping hands", tags: "clap applause bravo" },
  { file: "party", label: "Party popper", tags: "party celebrate confetti yay" },
  { file: "laugh", label: "Laughing face", tags: "laugh funny lol haha" },
  { file: "football", label: "Football", tags: "football nfl touchdown ball" },
  { file: "rocket", label: "Rocket", tags: "rocket launch space go" },
  { file: "star", label: "Star", tags: "star gold shine favorite" },
  { file: "confetti", label: "Confetti", tags: "confetti celebrate party rain" },
  { file: "flames", label: "Flames", tags: "flames fire burn hot" },
];
/** The path a chat message carries; it sits beside wherever Zuno is served. */
export const gifPath = (file: string) => `gifs/${file}.gif`;
/** The shelf, searched by the words a person types. */
export function searchGifs(q: string): Gif[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return GIFS;
  return GIFS.filter((g) => words.every((w) => `${g.label} ${g.tags} ${g.file}`.toLowerCase().includes(w)));
}
