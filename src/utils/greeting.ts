/** Time-of-day greeting for the dashboard header. */
export function timeGreeting(date: Date = new Date()): string {
  const h = date.getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 22) return 'Good evening';
  return 'Good night';
}

/** Short motivational line for a savings goal, based on percent complete. */
export function goalMilestone(percent: number): string {
  if (percent >= 100) return 'Goal reached. Well done.';
  if (percent >= 75) return 'Almost there. One final push.';
  if (percent >= 50) return "Halfway there. You're on track.";
  if (percent >= 25) return 'Good start. Keep the momentum going.';
  return 'Every contribution counts.';
}
