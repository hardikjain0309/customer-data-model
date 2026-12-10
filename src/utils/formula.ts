/**
 * Formulas are arithmetic over one source's columns: column names, numbers,
 * + - * /, unary minus and parentheses. Nothing else is accepted.
 */

type Token =
  | { kind: 'column'; value: string; at: number }
  | { kind: 'number'; value: string; at: number }
  | { kind: 'op'; value: '+' | '-' | '*' | '/'; at: number }
  | { kind: 'paren'; value: '(' | ')'; at: number }

export interface FormulaCheck {
  /** Distinct column names in the order they first appear. */
  columns: string[]
  /** Columns the formula uses that the source does not have. */
  unknown: string[]
  /** Why the formula cannot be read. Null when it parses. */
  syntaxError: string | null
}

function tokenize(formula: string): Token[] | string {
  const tokens: Token[] = []
  let i = 0
  while (i < formula.length) {
    const char = formula[i]
    if (/\s/.test(char)) {
      i += 1
      continue
    }
    const word = /^[A-Za-z_][A-Za-z0-9_]*/.exec(formula.slice(i))
    if (word) {
      tokens.push({ kind: 'column', value: word[0], at: i })
      i += word[0].length
      continue
    }
    const number = /^\d+(\.\d+)?/.exec(formula.slice(i))
    if (number) {
      tokens.push({ kind: 'number', value: number[0], at: i })
      i += number[0].length
      continue
    }
    if (char === '+' || char === '-' || char === '*' || char === '/') {
      tokens.push({ kind: 'op', value: char, at: i })
      i += 1
      continue
    }
    if (char === '(' || char === ')') {
      tokens.push({ kind: 'paren', value: char, at: i })
      i += 1
      continue
    }
    return `"${char}" is not allowed. Use column names, numbers, + - * / and parentheses.`
  }
  return tokens
}

/** Recursive descent over expr := term (+|- term)*, term := factor (*|/ factor)*. */
function parse(tokens: Token[]): string | null {
  let position = 0
  const peek = () => tokens[position]
  const describe = (token: Token | undefined) => (token ? `"${token.value}"` : 'the end')

  function factor(): string | null {
    const token = peek()
    if (!token) return tokens.length === 0 ? 'Write a formula.' : 'The formula ends too early.'
    if (token.kind === 'op' && token.value === '-') {
      position += 1
      return factor()
    }
    if (token.kind === 'column' || token.kind === 'number') {
      position += 1
      return null
    }
    if (token.kind === 'paren' && token.value === '(') {
      position += 1
      const inner = expr()
      if (inner) return inner
      const close = peek()
      if (!close || close.kind !== 'paren' || close.value !== ')') return 'A "(" is never closed.'
      position += 1
      return null
    }
    return `Expected a column or number, found ${describe(token)}.`
  }

  function term(): string | null {
    let error = factor()
    while (!error) {
      const token = peek()
      if (token?.kind !== 'op' || (token.value !== '*' && token.value !== '/')) break
      position += 1
      error = factor()
    }
    return error
  }

  function expr(): string | null {
    let error = term()
    while (!error) {
      const token = peek()
      if (token?.kind !== 'op' || (token.value !== '+' && token.value !== '-')) break
      position += 1
      error = term()
    }
    return error
  }

  const error = expr()
  if (error) return error
  const rest = peek()
  if (rest) {
    if (rest.kind === 'paren' && rest.value === ')') return 'There is a ")" with no matching "(".'
    return `Expected an operator before ${describe(rest)}.`
  }
  return null
}

export function checkFormula(formula: string, available: readonly string[]): FormulaCheck {
  const tokens = tokenize(formula)
  if (typeof tokens === 'string') return { columns: [], unknown: [], syntaxError: tokens }
  const columns = [...new Set(tokens.filter(token => token.kind === 'column').map(token => token.value))]
  const known = new Set(available)
  return {
    columns,
    unknown: columns.filter(column => !known.has(column)),
    syntaxError: parse(tokens),
  }
}

/** Collapses runs of whitespace so equal formulas compare equal. */
export function normalizeFormula(formula: string): string {
  return formula.trim().replace(/\s+/g, ' ')
}
