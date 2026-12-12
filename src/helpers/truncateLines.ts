export interface TruncateOptions {
  /** Lines shown before cutting off. Dictated default: 3. */
  maxLines?: number
  /** Indent applied to continuation lines so values line up under their bullet. */
  indent?: string
}

/**
 * Large values are shown pretty-printed but cut off:
 *
 *   {
 *     "id": 1,
 *     "name": "x",
 *   … 7 more lines below
 */
export function truncateLines(text: string, { maxLines = 3, indent = '' }: TruncateOptions = {}): string {
  const lines = text.split('\n')
  const shown = lines.slice(0, maxLines)
  const hidden = lines.length - shown.length
  if (hidden > 0) shown.push(`… ${hidden} more line${hidden === 1 ? '' : 's'} below`)
  return shown.map((line, i) => (i === 0 ? line : indent + line)).join('\n')
}
