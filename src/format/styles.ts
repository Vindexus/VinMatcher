/**
 * PINNED — come back to this later (NOTES.md "Output styles").
 *
 * Errors need to render in different styles:
 *  - 'plain' : no colours (CI logs, snapshots)
 *  - 'ansi'  : console colours (terminal)
 *  - 'html'  : HTML markup (browser mode / UI / reports)
 *
 * Idea: formatErrors builds the message from semantic pieces (path, expected
 * value, actual value, hint) and a Styler decides how each piece looks.
 */
export type OutputStyle = 'plain' | 'ansi' | 'html'

export interface Styler {
  path(text: string): string
  expected(text: string): string
  actual(text: string): string
  hint(text: string): string
  /** Line breaks / indentation differ for HTML. */
  newline: string
}

export const plainStyler: Styler = {
  path: (t) => t,
  expected: (t) => t,
  actual: (t) => t,
  hint: (t) => t,
  newline: '\n',
}

// TODO: ansiStyler (consider Vitest's this.utils colours, e.g. EXPECTED_COLOR / RECEIVED_COLOR,
//       so we match its palette and respect NO_COLOR), htmlStyler (escape values!).
