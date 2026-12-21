/** Bangla digits, e.g. ৩০০. */
export const bn = (n: number) => n.toLocaleString('bn-BD');

/** Such as "৯ ফেব্রুয়ারি, রাত ১০:৩০". Shows are always at night. */
export function showTime(time: Date): string {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('bn-BD', { timeZone: 'Asia/Dhaka', ...options });
  const clock = format({ hour: 'numeric', minute: '2-digit', hour12: true })
    .formatToParts(time)
    .filter((part) => part.type === 'hour' || part.type === 'minute')
    .map((part) => part.value);
  return `${format({ day: 'numeric', month: 'long' }).format(time)}, রাত ${clock.join(':')}`;
}
