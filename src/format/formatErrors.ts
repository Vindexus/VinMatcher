import { formatPath } from '../core/getMatchErrors.js'
import type { MatchError } from '../core/types.js'
import { truncateLines } from '../helpers/truncateLines.js'

export interface FormatOptions {
  /** Value printer. Inside the matcher this is this.utils.stringify (or printExpected/printReceived for color). */
  print?: (value: unknown) => string
  /** Max lines per printed value before "… N more lines below". Default 3. */
  maxLines?: number
}

/**
 * Target format (from dictation):
 *
 *   Subject did not match. Found 3 errors:
 *    - expected users.email to be: "@gmail.com", but it was: "@email.com"
 *    - expected settings[7] to be: true, but it was: undefined
 *        hint: ...
 */
export function formatErrors(errors: MatchError[], options: FormatOptions = {}): string {
  const rawPrint = options.print ?? defaultPrint
  const print = (value: unknown) =>
    truncateLines(rawPrint(value), { maxLines: options.maxLines ?? 3, indent: '     ' })
  const count = `${errors.length} error${errors.length === 1 ? '' : 's'}`
  const lines = errors.flatMap((error) => [
    ` - ${formatError(error, print)}`,
    ...(error.hints ?? []).map((hint) => `     hint: ${hint.text}`),
  ])
  return [`Subject did not match. Found ${count}:`, ...lines].join('\n')
}

function formatError(error: MatchError, print: (v: unknown) => string): string {
  const where = formatPath(error.path)
  if (error.message) return `${where}: ${error.message}`
  switch (error.kind) {
    case 'missing-key':
      return `expected ${where} to be: ${print(error.expected)}, but it was undefined`
    case 'not-an-object':
      return `expected ${where} to be an object, but it was: ${print(error.actual)}`
    case 'type-mismatch':
      return `expected ${where} to be an object/array, but it was: ${print(error.actual)}`
    case 'asymmetric-failed':
      // error.expected is already a label like "Any<String>"
      return `expected ${where} to be: ${String(error.expected)}, but it was: ${print(error.actual)}`
    default:
      return `expected ${where} to be: ${print(error.expected)}, but it was: ${print(error.actual)}`
  }
}

function defaultPrint(value: unknown): string {
  if (value === undefined) return 'undefined'
  if (typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'bigint') return `${value}n`
  try {
    return JSON.stringify(value, null, 2) ?? String(value)
  } catch {
    return String(value)
  }
}
