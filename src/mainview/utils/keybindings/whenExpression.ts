// `when` expressions for keybindings (ADR-030): context keys combined with
// `&&`, `||`, `!`, parentheses, and `==` / `!=` comparisons, e.g.
// `listFocus && splitView` or `paneFocus == secondary`.

export type WhenNode =
  | { kind: "literal"; value: boolean }
  | { kind: "key"; key: string }
  | { kind: "compare"; key: string; value: string; negate: boolean }
  | { kind: "not"; operand: WhenNode }
  | { kind: "and"; operands: WhenNode[] }
  | { kind: "or"; operands: WhenNode[] };

export type WhenContext = Readonly<Record<string, string | boolean | undefined>>;

type Token =
  | { type: "ident"; value: string }
  | { type: "string"; value: string }
  | { type: "op"; value: "&&" | "||" | "!" | "(" | ")" | "==" | "!=" };

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < text.length) {
    const char = text[index];
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    const pair = text.slice(index, index + 2);
    if (pair === "&&" || pair === "||" || pair === "==" || pair === "!=") {
      tokens.push({ type: "op", value: pair });
      index += 2;
      continue;
    }
    if (char === "!" || char === "(" || char === ")") {
      tokens.push({ type: "op", value: char });
      index += 1;
      continue;
    }
    if (char === "'" || char === '"') {
      const end = text.indexOf(char, index + 1);
      if (end < 0) throw new Error(`Unterminated string in "${text}"`);
      tokens.push({ type: "string", value: text.slice(index + 1, end) });
      index = end + 1;
      continue;
    }
    const identifier = /^[A-Za-z0-9_.-]+/.exec(text.slice(index));
    if (!identifier) throw new Error(`Unexpected "${char}" in "${text}"`);
    tokens.push({ type: "ident", value: identifier[0] });
    index += identifier[0].length;
  }
  return tokens;
}

/** Parses a `when` expression; throws on a syntax error. */
export function parseWhen(text: string): WhenNode {
  const tokens = tokenize(text);
  let position = 0;
  const peek = () => tokens[position];
  const isOp = (value: string) => {
    const token = peek();
    return token?.type === "op" && token.value === value;
  };

  const parseOr = (): WhenNode => {
    const operands = [parseAnd()];
    while (isOp("||")) {
      position += 1;
      operands.push(parseAnd());
    }
    return operands.length === 1 ? operands[0] : { kind: "or", operands };
  };

  const parseAnd = (): WhenNode => {
    const operands = [parseUnary()];
    while (isOp("&&")) {
      position += 1;
      operands.push(parseUnary());
    }
    return operands.length === 1 ? operands[0] : { kind: "and", operands };
  };

  const parseUnary = (): WhenNode => {
    if (isOp("!")) {
      position += 1;
      return { kind: "not", operand: parseUnary() };
    }
    if (isOp("(")) {
      position += 1;
      const inner = parseOr();
      if (!isOp(")")) throw new Error(`Missing ")" in "${text}"`);
      position += 1;
      return inner;
    }
    const token = peek();
    if (token?.type !== "ident") throw new Error(`Expected a context key in "${text}"`);
    position += 1;
    if (token.value === "true" || token.value === "false") {
      return { kind: "literal", value: token.value === "true" };
    }
    if (isOp("==") || isOp("!=")) {
      const negate = (peek() as { value: string }).value === "!=";
      position += 1;
      const value = peek();
      if (value?.type !== "ident" && value?.type !== "string") {
        throw new Error(`Expected a value in "${text}"`);
      }
      position += 1;
      return { kind: "compare", key: token.value, value: value.value, negate };
    }
    return { kind: "key", key: token.value };
  };

  if (tokens.length === 0) return { kind: "literal", value: true };
  const node = parseOr();
  if (position < tokens.length) throw new Error(`Unexpected input in "${text}"`);
  return node;
}

export function evaluateWhen(node: WhenNode, context: WhenContext): boolean {
  switch (node.kind) {
    case "literal":
      return node.value;
    case "key":
      return Boolean(context[node.key]);
    case "compare": {
      const equal = String(context[node.key] ?? "") === node.value;
      return node.negate ? !equal : equal;
    }
    case "not":
      return !evaluateWhen(node.operand, context);
    case "and":
      return node.operands.every((operand) => evaluateWhen(operand, context));
    case "or":
      return node.operands.some((operand) => evaluateWhen(operand, context));
  }
}
