/**
 * A headline split into words of letters, for the letter-by-letter rise
 * (CharReveal). Each letter keeps a running index that skips spaces, so the
 * stagger flows across words. The caller renders each word as one unit
 * that can't wrap: the letters are inline-blocks, and a browser may break a
 * line between any two of them ("PRIME VOLLEYBA / LL / LEAGUE").
 */
export interface RevealChar {
  ch: string;
  i: number;
}

export function revealWords(text: string): RevealChar[][] {
  let i = 0;
  return text
    .split(" ")
    .filter((word) => word.length > 0)
    .map((word) => [...word].map((ch) => ({ ch, i: i++ })));
}
