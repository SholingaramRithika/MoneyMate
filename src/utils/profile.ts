/** Initial shown in the profile avatar. Falls back to the brand letter until the user sets a name. */
export function profileInitial(name?: string): string {
  const first = name?.trim().charAt(0);
  return first ? first.toUpperCase() : 'M';
}
