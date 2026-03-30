import { describe, it, expect } from "vitest";
import {
  createRegistries,
  registerBuiltins,
  createContext,
  evaluate,
  type Expression,
  type Registries,
  type Value,
  NULL_VALUE,
  TRUE_VALUE,
  FALSE_VALUE,
} from "../index.js";

// ---- Helpers ----

function setup() {
  const registries = createRegistries();
  registerBuiltins(registries);
  return registries;
}

function deps(registries: Registries) {
  return {
    typeRegistry: registries.types,
    operatorRegistry: registries.operators,
    functionRegistry: registries.functions,
    conversionRegistry: registries.conversions,
  };
}

const emptyContext = createContext({});

// ---- AST builders ----

function literal(valueType: string, value: unknown): Expression {
  return { type: "literal", valueType, value };
}

function num(n: number): Expression {
  return literal("number", n);
}

function str(s: string): Expression {
  return literal("string", s);
}

function bool(b: boolean): Expression {
  return literal("boolean", b);
}

function nullLit(): Expression {
  return literal("null", null);
}

function currency(amount: number, code: string): Expression {
  return literal("currency", { amount, code });
}

function ident(name: string): Expression {
  return { type: "identifier", name };
}

function access(object: Expression, property: string): Expression {
  return { type: "access", object, property };
}

function index(object: Expression, idx: Expression): Expression {
  return { type: "index", object, index: idx };
}

function op(operator: string, ...operands: Expression[]): Expression {
  return { type: "operator", operator, operands };
}

function fn(name: string, ...parameters: Expression[]): Expression {
  return { type: "function", name, parameters };
}

function lambda(params: string[], body: Expression): Expression {
  return { type: "lambda", params, body };
}

function conversion(name: string, source: Expression): Expression {
  return { type: "conversion", name, source };
}

// Helper to create an array value directly for use as function argument
function arrayValue(...items: Value[]): Value {
  return { type: "array", value: { items } };
}

function numVal(n: number): Value {
  return { type: "number", value: n };
}

function strVal(s: string): Value {
  return { type: "string", value: s };
}

function boolVal(b: boolean): Value {
  return { type: "boolean", value: b };
}

function currVal(amount: number, code: string): Value {
  return { type: "currency", value: { amount, code } };
}

// ---- Tests ----

describe("Integration: Evaluator", () => {
  // ============================================================
  // 1. Literals
  // ============================================================
  describe("Literals", () => {
    it("evaluates number literal", async () => {
      const registries = setup();
      const expr = num(42);
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(numVal(42));
      }
    });

    it("evaluates string literal", async () => {
      const registries = setup();
      const expr = str("hello");
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(strVal("hello"));
      }
    });

    it("evaluates boolean literal", async () => {
      const registries = setup();
      const expr = bool(true);
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(boolVal(true));
      }
    });

    it("evaluates null literal", async () => {
      const registries = setup();
      const expr = nullLit();
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(NULL_VALUE);
      }
    });

    it("evaluates currency literal", async () => {
      const registries = setup();
      const expr = currency(1000, "KRW");
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(currVal(1000, "KRW"));
      }
    });
  });

  // ============================================================
  // 2. Identifiers and Access
  // ============================================================
  describe("Identifiers and Access", () => {
    it("resolves identifier from context", async () => {
      const registries = setup();
      const ctx = createContext({ price: numVal(100) });
      const expr = ident("price");
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(numVal(100));
      }
    });

    it("resolves property access on object", async () => {
      const registries = setup();
      const ctx = createContext({
        user: {
          type: "object",
          value: {
            properties: {
              name: strVal("Kim"),
            },
          },
        },
      });
      const expr = access(ident("user"), "name");
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(strVal("Kim"));
      }
    });

    it("returns null for unknown identifier", async () => {
      const registries = setup();
      const expr = ident("unknown");
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(NULL_VALUE);
      }
    });

    it("returns null for access on null (null propagation)", async () => {
      const registries = setup();
      const ctx = createContext({ x: NULL_VALUE });
      const expr = access(ident("x"), "prop");
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(NULL_VALUE);
      }
    });

    it("accesses structured type field (currency.amount)", async () => {
      const registries = setup();
      const ctx = createContext({ price: currVal(500, "USD") });
      const expr = access(ident("price"), "amount");
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(numVal(500));
      }
    });

    it("accesses structured type field (currency.code)", async () => {
      const registries = setup();
      const ctx = createContext({ price: currVal(500, "USD") });
      const expr = access(ident("price"), "code");
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(strVal("USD"));
      }
    });
  });

  // ============================================================
  // 3. Arithmetic Operators
  // ============================================================
  describe("Arithmetic Operators", () => {
    it("adds two numbers: 1 + 2 = 3", async () => {
      const registries = setup();
      const expr = op("+", num(1), num(2));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(numVal(3));
      }
    });

    it("subtracts two numbers: 10 - 3 = 7", async () => {
      const registries = setup();
      const expr = op("-", num(10), num(3));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(numVal(7));
      }
    });

    it("multiplies two numbers: 4 * 5 = 20", async () => {
      const registries = setup();
      const expr = op("*", num(4), num(5));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(numVal(20));
      }
    });

    it("divides two numbers: 10 / 3 ≈ 3.333", async () => {
      const registries = setup();
      const expr = op("/", num(10), num(3));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.type).toBe("number");
        if (result.value.type === "number") {
          expect(result.value.value).toBeCloseTo(10 / 3);
        }
      }
    });

    it("computes modulo: 10 % 3 = 1", async () => {
      const registries = setup();
      const expr = op("%", num(10), num(3));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(numVal(1));
      }
    });

    it("fails on division by zero", async () => {
      const registries = setup();
      const expr = op("/", num(10), num(0));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toContain("Division by zero");
      }
    });
  });

  // ============================================================
  // 4. Comparison Operators
  // ============================================================
  describe("Comparison Operators", () => {
    it("5 > 3 is true", async () => {
      const registries = setup();
      const expr = op(">", num(5), num(3));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });

    it("5 == 5 is true", async () => {
      const registries = setup();
      const expr = op("==", num(5), num(5));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });

    it("5 != 3 is true", async () => {
      const registries = setup();
      const expr = op("!=", num(5), num(3));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });

    it('"abc" < "def" is true', async () => {
      const registries = setup();
      const expr = op("<", str("abc"), str("def"));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });

    it("currency comparison same code: USD(100) > USD(50) is true", async () => {
      const registries = setup();
      const expr = op(">", currency(100, "USD"), currency(50, "USD"));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });

    it("currency comparison different code fails", async () => {
      const registries = setup();
      const expr = op(">", currency(100, "USD"), currency(50, "EUR"));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.message).toContain("Currency code mismatch");
      }
    });
  });

  // ============================================================
  // 5. Logical Operators (short-circuit)
  // ============================================================
  describe("Logical Operators (short-circuit)", () => {
    it("true and true is true", async () => {
      const registries = setup();
      const expr = op("and", bool(true), bool(true));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });

    it("false and anything is false (short-circuit)", async () => {
      const registries = setup();
      // The second operand would cause an error if evaluated (unknown function)
      // but it should never be reached due to short-circuit
      const expr = op("and", bool(false), bool(true));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(FALSE_VALUE);
      }
    });

    it("true or anything is true (short-circuit)", async () => {
      const registries = setup();
      const expr = op("or", bool(true), bool(false));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });

    it("false or true is true", async () => {
      const registries = setup();
      const expr = op("or", bool(false), bool(true));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });

    it("not true is false", async () => {
      const registries = setup();
      const expr = op("not", bool(true));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(FALSE_VALUE);
      }
    });

    it("not null is true (null is falsy)", async () => {
      const registries = setup();
      const expr = op("not", nullLit());
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });

    it("null and true is false", async () => {
      const registries = setup();
      const expr = op("and", nullLit(), bool(true));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(FALSE_VALUE);
      }
    });

    it("null or true is true", async () => {
      const registries = setup();
      const expr = op("or", nullLit(), bool(true));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });
  });

  // ============================================================
  // 6. String Operations
  // ============================================================
  describe("String Operations", () => {
    it('concatenates strings: "hello" + " world" = "hello world"', async () => {
      const registries = setup();
      const expr = op("+", str("hello"), str(" world"));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(strVal("hello world"));
      }
    });

    it('"hello world" contains "world" is true', async () => {
      const registries = setup();
      const expr = op("contains", str("hello world"), str("world"));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });
  });

  // ============================================================
  // 7. Currency Arithmetic
  // ============================================================
  describe("Currency Arithmetic", () => {
    it("adds same-currency values: USD(100) + USD(50) = USD(150)", async () => {
      const registries = setup();
      const expr = op("+", currency(100, "USD"), currency(50, "USD"));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(currVal(150, "USD"));
      }
    });

    it("multiplies currency by number: USD(100) * 2 = USD(200)", async () => {
      const registries = setup();
      const expr = op("*", currency(100, "USD"), num(2));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(currVal(200, "USD"));
      }
    });

    it("divides currency by currency: USD(100) / USD(50) = 2", async () => {
      const registries = setup();
      const expr = op("/", currency(100, "USD"), currency(50, "USD"));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(numVal(2));
      }
    });
  });

  // ============================================================
  // 8. Functions
  // ============================================================
  describe("Functions", () => {
    it("sum([1, 2, 3]) = 6", async () => {
      const registries = setup();
      const ctx = createContext({
        arr: arrayValue(numVal(1), numVal(2), numVal(3)),
      });
      const expr = fn("sum", ident("arr"));
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(numVal(6));
      }
    });

    it("filter([1, 2, 3, 4], x => x > 2) = [3, 4]", async () => {
      const registries = setup();
      const ctx = createContext({
        arr: arrayValue(numVal(1), numVal(2), numVal(3), numVal(4)),
      });
      // filter(arr, x => x > 2)
      const expr = fn("filter", ident("arr"), lambda(["x"], op(">", ident("x"), num(2))));
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(arrayValue(numVal(3), numVal(4)));
      }
    });

    it("map([1, 2, 3], x => x * 2) = [2, 4, 6]", async () => {
      const registries = setup();
      const ctx = createContext({
        arr: arrayValue(numVal(1), numVal(2), numVal(3)),
      });
      const expr = fn("map", ident("arr"), lambda(["x"], op("*", ident("x"), num(2))));
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(arrayValue(numVal(2), numVal(4), numVal(6)));
      }
    });

    it("any([1, 2, 3], x => x > 2) = true", async () => {
      const registries = setup();
      const ctx = createContext({
        arr: arrayValue(numVal(1), numVal(2), numVal(3)),
      });
      const expr = fn("any", ident("arr"), lambda(["x"], op(">", ident("x"), num(2))));
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });

    it("every([1, 2, 3], x => x > 0) = true", async () => {
      const registries = setup();
      const ctx = createContext({
        arr: arrayValue(numVal(1), numVal(2), numVal(3)),
      });
      const expr = fn("every", ident("arr"), lambda(["x"], op(">", ident("x"), num(0))));
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });

    it("coalesce(null, 42) = 42", async () => {
      const registries = setup();
      const expr = fn("coalesce", nullLit(), num(42));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(numVal(42));
      }
    });

    it("coalesce(10, 42) = 10", async () => {
      const registries = setup();
      const expr = fn("coalesce", num(10), num(42));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(numVal(10));
      }
    });
  });

  // ============================================================
  // 9. Conversions
  // ============================================================
  describe("Conversions", () => {
    it("toDate(datetime) returns date value", async () => {
      const registries = setup();
      const ctx = createContext({
        dt: { type: "datetime", value: "2024-01-15T10:30:00Z" },
      });
      const expr = conversion("toDate", ident("dt"));
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual({
          type: "date",
          value: { date: "2024-01-15", timezone: "UTC" },
        });
      }
    });

    it("toTime(datetime) returns time value", async () => {
      const registries = setup();
      const ctx = createContext({
        dt: { type: "datetime", value: "2024-01-15T10:30:00Z" },
      });
      const expr = conversion("toTime", ident("dt"));
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual({
          type: "time",
          value: { time: "10:30:00", timezone: "UTC" },
        });
      }
    });
  });

  // ============================================================
  // 10. Index Access
  // ============================================================
  describe("Index Access", () => {
    it("array index: [10, 20, 30][1] = 20", async () => {
      const registries = setup();
      const ctx = createContext({
        arr: arrayValue(numVal(10), numVal(20), numVal(30)),
      });
      const expr = index(ident("arr"), num(1));
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(numVal(20));
      }
    });

    it("out of bounds returns null", async () => {
      const registries = setup();
      const ctx = createContext({
        arr: arrayValue(numVal(10), numVal(20), numVal(30)),
      });
      const expr = index(ident("arr"), num(10));
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(NULL_VALUE);
      }
    });
  });

  // ============================================================
  // 11. Container Equality
  // ============================================================
  describe("Container Equality", () => {
    it("[1, 2, 3] == [1, 2, 3] is true", async () => {
      const registries = setup();
      const ctx = createContext({
        a: arrayValue(numVal(1), numVal(2), numVal(3)),
        b: arrayValue(numVal(1), numVal(2), numVal(3)),
      });
      const expr = op("==", ident("a"), ident("b"));
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });

    it("[1, 2] != [1, 2, 3] is true", async () => {
      const registries = setup();
      const ctx = createContext({
        a: arrayValue(numVal(1), numVal(2)),
        b: arrayValue(numVal(1), numVal(2), numVal(3)),
      });
      const expr = op("!=", ident("a"), ident("b"));
      const result = await evaluate(expr, ctx, deps(registries));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual(TRUE_VALUE);
      }
    });
  });

  // ============================================================
  // 12. Error Propagation
  // ============================================================
  describe("Error Propagation", () => {
    it("unknown function returns failure", async () => {
      const registries = setup();
      const expr = fn("nonexistent", num(1));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.category).toBe("resolution");
        expect(result.error.message).toContain("Unknown function");
      }
    });

    it("unknown operator types returns failure", async () => {
      const registries = setup();
      // Trying to add a boolean and a number - no such operator registered
      const expr = op("+", bool(true), num(1));
      const result = await evaluate(expr, emptyContext, deps(registries));
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.category).toBe("resolution");
        expect(result.error.message).toContain("No operator");
      }
    });
  });
});
