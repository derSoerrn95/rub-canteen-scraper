/** A recap of a year that has only just begun is no recap: each one opens on 1 December. */
export function isReleased(year: number, today: string): boolean {
  const current = Number(today.slice(0, 4));
  return year < current || (year === current && today.slice(5, 7) === "12");
}

/** The next recap to announce on the start page */
export function upcomingYear(today: string): number {
  const current = Number(today.slice(0, 4));
  return isReleased(current, today) ? current + 1 : current;
}
