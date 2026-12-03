/** Names are stored lowercase by the backend -> "nour ahmed" becomes "Nour Ahmed". */
export const titleCase = (name?: string | null) =>
  (name ?? "").replace(/(^|\s)(\p{L})/gu, (_, space: string, letter: string) => space + letter.toUpperCase());
