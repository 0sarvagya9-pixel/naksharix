/** A deliberately small AST interpreter for explicitly bound authored copy.
 * It never imports/evaluates application modules, globals, methods or I/O.
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), ts = require("typescript");
export class SourceSlot {
  constructor(name) { if (!/^[A-Za-z][A-Za-z0-9]*$/.test(name)) throw Error("Invalid source slot"); this.name = name; }
}
export class AuthoredSourceFunction {}
export const unwrapSource = raw => {
  let node = raw;
  while (node && (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node))) node = node.expression;
  return node;
};
const key = node => node && (ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isNumericLiteral(node)) ? node.text : undefined;
const safeKey = value => typeof value === "string" || Number.isInteger(value) ? !["__proto__", "prototype", "constructor"].includes(String(value)) : false;
const primitive = value => value === null || value === undefined || ["string", "number", "boolean"].includes(typeof value);

export function authoredSourceModule(file, text, callable = []) {
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  if (tree.parseDiagnostics.length) throw Error("Cannot parse authored source: " + file);
  const functions = new Map(), top = new Map(), allowed = new Set(callable);
  const closures = new WeakMap();
  const printer = ts.createPrinter({ removeComments: true });
  const expressionText = node => printer.printNode(ts.EmitHint.Expression, node, tree);
  function bindings(expressions = {}) {
    return new Map(Object.entries(expressions).map(([source, slot]) => {
      if (!(slot instanceof SourceSlot)) throw Error("Expression bindings must be symbolic source slots");
      const parsed = ts.createSourceFile("binding.ts", "(" + source + ");", ts.ScriptTarget.Latest, true);
      if (parsed.parseDiagnostics.length || parsed.statements.length !== 1 || !ts.isExpressionStatement(parsed.statements[0])) throw Error("Invalid symbolic expression binding");
      return [printer.printNode(ts.EmitHint.Expression, unwrapSource(parsed.statements[0].expression), parsed), slot];
    }));
  }
  function declarations(statements, target) {
    for (const statement of statements) if (ts.isVariableStatement(statement)) {
      if (!(statement.declarationList.flags & ts.NodeFlags.Const)) continue;
      for (const node of statement.declarationList.declarations) if (ts.isIdentifier(node.name) && node.initializer) {
        if (target.has(node.name.text)) throw Error("Duplicate source constant: " + file);
        target.set(node.name.text, node.initializer);
      }
    }
  }
  declarations(tree.statements, top);
  for (const statement of tree.statements) if (ts.isFunctionDeclaration(statement) && statement.name) functions.set(statement.name.text, statement);
  const fail = node => { throw Error("Unsupported authored expression: " + file + ":" + (node ? ts.SyntaxKind[node.kind] : "missing")); };
  function scope(name, values = {}, expressions = {}) {
    const fn = functions.get(name); if (!fn?.body) throw Error("Missing authored function: " + file + "#" + name);
    const locals = new Map(top); declarations(fn.body.statements, locals);
    return { fn, locals, values, expressions: bindings(expressions) };
  }
  function value(raw, context = { locals: top, values: {} }, resolving = new Set(), depth = 0) {
    if (depth > 80) throw Error("Recursive authored source: " + file);
    const node = unwrapSource(raw); if (!node) return fail(node);
    if (ts.isCallExpression(node) && context.expressions?.has(expressionText(node))) return context.expressions.get(expressionText(node));
    const next = n => value(n, context, resolving, depth + 1);
    if (ts.isStringLiteralLike(node)) return node.text;
    if (ts.isNumericLiteral(node)) return Number(node.text);
    if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (node.kind === ts.SyntaxKind.NullKeyword) return null;
    if (ts.isIdentifier(node)) {
      if (Object.hasOwn(context.values, node.text)) return context.values[node.text];
      if (node.text === "undefined") return undefined;
      if (!context.locals.has(node.text) || resolving.has(node.text)) return fail(node);
      return value(context.locals.get(node.text), context, new Set([...resolving, node.text]), depth + 1);
    }
    if (ts.isArrayLiteralExpression(node)) return node.elements.map(next);
    if (ts.isArrowFunction(node)) {
      if (ts.isBlock(node.body) || node.parameters.some(parameter => !ts.isIdentifier(parameter.name) || parameter.dotDotDotToken || parameter.initializer)) return fail(node);
      const result = new AuthoredSourceFunction();
      closures.set(result, { node, context }); return result;
    }
    if (ts.isObjectLiteralExpression(node)) {
      const result = Object.create(null), authoredKeys = new Set();
      for (const property of node.properties) {
        if (ts.isSpreadAssignment(property)) {
          const source = next(property.expression);
          if (!source || Array.isArray(source) || source instanceof SourceSlot || typeof source !== "object") return fail(property);
          Object.assign(result, source); continue;
        }
        if (!(ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property))) return fail(property);
        const name = key(property.name); if (!safeKey(name) || authoredKeys.has(name)) return fail(property);
        authoredKeys.add(name);
        result[name] = next(ts.isPropertyAssignment(property) ? property.initializer : property.name);
      }
      return result;
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const object = next(node.expression), name = ts.isPropertyAccessExpression(node) ? node.name.text : next(node.argumentExpression);
      if (!safeKey(name) || !object || typeof object !== "object" || object instanceof SourceSlot) return fail(node);
      return Object.hasOwn(object, name) ? object[name] : undefined;
    }
    if (ts.isTemplateExpression(node)) {
      let result = node.head.text;
      for (const span of node.templateSpans) {
        const part = next(span.expression);
        if (part instanceof SourceSlot) result += "{" + part.name + "}";
        else if (primitive(part)) result += String(part);
        else return fail(span.expression);
        result += span.literal.text;
      }
      return result;
    }
    if (ts.isConditionalExpression(node)) {
      const condition = next(node.condition); if (!primitive(condition)) return fail(node.condition);
      return next(condition ? node.whenTrue : node.whenFalse);
    }
    if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
      const operand = next(node.operand); if (!primitive(operand)) return fail(node); return !operand;
    }
    if (ts.isBinaryExpression(node)) {
      const left = next(node.left), op = node.operatorToken.kind;
      if (op === ts.SyntaxKind.QuestionQuestionToken) return left ?? next(node.right);
      if (left instanceof SourceSlot) return fail(node.left);
      if (op === ts.SyntaxKind.BarBarToken) return left || next(node.right);
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) return left && next(node.right);
      if (!primitive(left)) return fail(node.left);
      const right = next(node.right); if (!primitive(right)) return fail(node.right);
      if (op === ts.SyntaxKind.EqualsEqualsEqualsToken) return left === right;
      if (op === ts.SyntaxKind.ExclamationEqualsEqualsToken) return left !== right;
      if (op === ts.SyntaxKind.GreaterThanEqualsToken) return left >= right;
      if (op === ts.SyntaxKind.LessThanEqualsToken) return left <= right;
      if (op === ts.SyntaxKind.GreaterThanToken) return left > right;
      if (op === ts.SyntaxKind.LessThanToken) return left < right;
      if (op === ts.SyntaxKind.PlusToken && typeof left === "string" && typeof right === "string") return left + right;
      return fail(node);
    }
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && allowed.has(node.expression.text)) {
      const fn = functions.get(node.expression.text);
      if (!fn || fn.parameters.length !== node.arguments.length || fn.parameters.some(p => !ts.isIdentifier(p.name))) return fail(node);
      const values = Object.fromEntries(fn.parameters.map((p, index) => [p.name.text, next(node.arguments[index])]));
      return run(scope(node.expression.text, values), depth + 1);
    }
    return fail(node);
  }
  function run(context, depth = 0) {
    function statements(list) {
      for (const statement of list) {
        if (ts.isVariableStatement(statement)) continue; // lazy, source-local constants only
        if (ts.isReturnStatement(statement)) return { returned: true, value: value(statement.expression, context, new Set(), depth + 1) };
        if (ts.isIfStatement(statement)) {
          const condition = value(statement.expression, context, new Set(), depth + 1);
          if (!primitive(condition)) return fail(statement.expression);
          const branch = condition ? statement.thenStatement : statement.elseStatement;
          if (!branch) continue;
          const result = statements(ts.isBlock(branch) ? branch.statements : [branch]);
          if (result) return result;
        } else return fail(statement);
      }
    }
    const result = statements(context.fn.body.statements);
    if (!result?.returned) throw Error("Authored function has no selected return: " + file + "#" + context.fn.name.text);
    return result.value;
  }
  return {
    file, tree, text, functions,
    node(name) { if (!top.has(name)) throw Error("Missing authored table: " + file + "#" + name); return unwrapSource(top.get(name)); },
    table(name) { return value(this.node(name)); },
    call(name, values = {}, expressions = {}) { if (!allowed.has(name)) throw Error("Unbound authored function: " + name); return run(scope(name, values, expressions)); },
    invoke(closure, values) {
      const record = closures.get(closure); if (!record) throw Error("Unknown authored closure");
      const parameters = record.node.parameters.map(parameter => parameter.name.text);
      if (parameters.length !== Object.keys(values).length || parameters.some(name => !Object.hasOwn(values, name))) throw Error("Unbound authored closure parameters");
      return value(record.node.body, { ...record.context, values: { ...record.context.values, ...values } });
    },
    local(name, variable, values = {}) {
      const context = scope(name, values); if (!context.locals.has(variable)) throw Error("Missing authored local: " + name + "." + variable);
      return value(context.locals.get(variable), context);
    },
    expression(node, values = {}, name, expressions = {}) { return value(node, name ? scope(name, values, expressions) : { locals: top, values, expressions: bindings(expressions) }); },
  };
}
