/**
 * Shorten long strings for display: keeps the start and end, e.g.
 *   shortenString('abcdefghijklmnopqrstuvwxyz', 12) → 'abcde…uvwxyz'
 */
export function shortenString(value: string, maxLength = 80, ellipsis = '…'): string {
  if (value.length <= maxLength) return value
  const keep = Math.max(0, maxLength - ellipsis.length)
  const head = Math.ceil(keep / 2)
  const tail = keep - head
  return value.slice(0, head) + ellipsis + (tail > 0 ? value.slice(-tail) : '')
}
