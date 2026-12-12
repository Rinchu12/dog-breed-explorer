/** English singular/plural choice: `pluralize(1, 'breed', 'breeds')` → "breed". */
export function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}
