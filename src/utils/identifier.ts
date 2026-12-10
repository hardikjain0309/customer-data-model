/** Table and column names are what dashboard SQL refers to, so they must be plain SQL identifiers. */
const IDENTIFIER = /^[a-z][a-z0-9_]*$/
const MAX_LENGTH = 63

export function identifierProblem(value: string, label: string): string | null {
  if (!value) return `Give the ${label} a name.`
  if (value.length > MAX_LENGTH) return `Keep the ${label} name to ${MAX_LENGTH} characters or fewer.`
  if (!IDENTIFIER.test(value)) {
    return `Use lowercase letters, numbers and underscores for the ${label} name, starting with a letter.`
  }
  return null
}

/** "Net Sales %" becomes "net_sales". */
export function toIdentifier(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^[^a-z]+/, '')
    .replace(/_+$/, '')
    .slice(0, MAX_LENGTH)
}
