import { describe, it, expect } from "vitest";
import { validate, createContext, type ContextSchema, type Value } from "../index.js";

// ---- Helpers ----

const num = (n: number): Value => ({ type: "number", value: n });
const str = (s: string): Value => ({ type: "string", value: s });
const bool = (b: boolean): Value => ({ type: "boolean", value: b });
const nullValue: Value = { type: "null" };
const currency = (amount: number, code: string): Value => ({
  type: "currency",
  value: { amount, code },
});
const arr = (items: Value[]): Value => ({ type: "array", value: { items } });
const obj = (properties: Record<string, Value>): Value => ({
  type: "object",
  value: { properties },
});

// ---- Test Schema ----

const schema: ContextSchema = {
  fields: [
    { kind: "scalar", name: "price", type: "number" },
    { kind: "scalar", name: "name", type: "string" },
    { kind: "scalar", name: "isActive", type: "boolean" },
    { kind: "scalar", name: "amount", type: "currency" },
    { kind: "scalar", name: "optionalField", type: "number", optional: true },
    { kind: "enum", name: "status", values: ["active", "inactive"] },
    {
      kind: "object",
      name: "user",
      fields: [
        { kind: "scalar", name: "age", type: "number" },
        { kind: "scalar", name: "email", type: "string" },
      ],
    },
    {
      kind: "array",
      name: "orders",
      elementType: {
        kind: "object",
        name: "item",
        fields: [{ kind: "scalar", name: "total", type: "number" }],
      },
    },
  ],
};

// ================================================================
// 1. Valid Context
// ================================================================

describe("Valid Context", () => {
  it("fully conforming context produces no diagnostics", () => {
    const context = createContext({
      price: num(100),
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      status: str("active"),
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: arr([obj({ total: num(500) }), obj({ total: num(200) })]),
    });
    expect(validate(context, schema)).toEqual([]);
  });

  it("optional field absent produces no diagnostics", () => {
    const context = createContext({
      price: num(100),
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      status: str("active"),
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: arr([]),
    });
    expect(validate(context, schema)).toEqual([]);
  });

  it("optional field null produces no diagnostics", () => {
    const context = createContext({
      price: num(100),
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      optionalField: nullValue,
      status: str("active"),
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: arr([]),
    });
    expect(validate(context, schema)).toEqual([]);
  });

  it("optional field with correct type produces no diagnostics", () => {
    const context = createContext({
      price: num(100),
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      optionalField: num(42),
      status: str("active"),
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: arr([]),
    });
    expect(validate(context, schema)).toEqual([]);
  });
});

// ================================================================
// 2. Required Field Missing
// ================================================================

describe("Required Field Missing", () => {
  it("missing required field produces diagnostic", () => {
    const context = createContext({
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      status: str("active"),
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: arr([]),
      // price missing
    });
    const diagnostics = validate(context, schema);
    expect(diagnostics.length).toBe(1);
    expect(diagnostics[0]!.path).toBe("price");
    expect(diagnostics[0]!.message).toContain("missing");
  });

  it("missing nested required field produces diagnostic with path", () => {
    const context = createContext({
      price: num(100),
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      status: str("active"),
      user: obj({ age: num(30) }), // email missing
      orders: arr([]),
    });
    const diagnostics = validate(context, schema);
    expect(diagnostics.length).toBe(1);
    expect(diagnostics[0]!.path).toBe("user.email");
  });
});

// ================================================================
// 3. Type Mismatch
// ================================================================

describe("Type Mismatch", () => {
  it("wrong scalar type produces diagnostic", () => {
    const context = createContext({
      price: str("not a number"), // should be number
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      status: str("active"),
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: arr([]),
    });
    const diagnostics = validate(context, schema);
    expect(diagnostics.length).toBe(1);
    expect(diagnostics[0]!.path).toBe("price");
    expect(diagnostics[0]!.message).toContain("number");
    expect(diagnostics[0]!.message).toContain("string");
  });

  it("wrong nested type produces diagnostic with path", () => {
    const context = createContext({
      price: num(100),
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      status: str("active"),
      user: obj({ age: str("thirty"), email: str("a@b.com") }), // age should be number
      orders: arr([]),
    });
    const diagnostics = validate(context, schema);
    expect(diagnostics.length).toBe(1);
    expect(diagnostics[0]!.path).toBe("user.age");
  });

  it("object where scalar expected produces diagnostic", () => {
    const context = createContext({
      price: obj({ value: num(100) }), // should be number
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      status: str("active"),
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: arr([]),
    });
    const diagnostics = validate(context, schema);
    expect(diagnostics.length).toBe(1);
    expect(diagnostics[0]!.path).toBe("price");
  });

  it("optional field with wrong type produces diagnostic", () => {
    const context = createContext({
      price: num(100),
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      optionalField: str("wrong"), // should be number
      status: str("active"),
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: arr([]),
    });
    const diagnostics = validate(context, schema);
    expect(diagnostics.length).toBe(1);
    expect(diagnostics[0]!.path).toBe("optionalField");
  });
});

// ================================================================
// 4. Enum Validation
// ================================================================

describe("Enum Validation", () => {
  it("invalid enum value produces diagnostic", () => {
    const context = createContext({
      price: num(100),
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      status: str("deleted"), // not in ["active", "inactive"]
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: arr([]),
    });
    const diagnostics = validate(context, schema);
    expect(diagnostics.length).toBe(1);
    expect(diagnostics[0]!.path).toBe("status");
    expect(diagnostics[0]!.message).toContain("deleted");
    expect(diagnostics[0]!.message).toContain("active");
  });

  it("non-string enum value produces diagnostic", () => {
    const context = createContext({
      price: num(100),
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      status: num(1), // should be string
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: arr([]),
    });
    const diagnostics = validate(context, schema);
    expect(diagnostics.length).toBe(1);
    expect(diagnostics[0]!.path).toBe("status");
    expect(diagnostics[0]!.message).toContain("string");
  });
});

// ================================================================
// 5. Array Validation
// ================================================================

describe("Array Validation", () => {
  it("array element type mismatch produces diagnostic with index path", () => {
    const context = createContext({
      price: num(100),
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      status: str("active"),
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: arr([
        obj({ total: num(500) }),
        obj({ total: str("wrong") }), // should be number
      ]),
    });
    const diagnostics = validate(context, schema);
    expect(diagnostics.length).toBe(1);
    expect(diagnostics[0]!.path).toBe("orders[1].total");
  });

  it("non-array where array expected produces diagnostic", () => {
    const context = createContext({
      price: num(100),
      name: str("Widget"),
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      status: str("active"),
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: str("not an array"), // should be array
    });
    const diagnostics = validate(context, schema);
    expect(diagnostics.length).toBe(1);
    expect(diagnostics[0]!.path).toBe("orders");
    expect(diagnostics[0]!.message).toContain("array");
  });
});

// ================================================================
// 6. Multiple Errors Collected
// ================================================================

describe("Multiple Errors Collected", () => {
  it("multiple errors are all collected at once", () => {
    const context = createContext({
      price: str("wrong"), // type mismatch
      name: num(123), // type mismatch
      isActive: bool(true),
      amount: currency(1000, "KRW"),
      status: str("deleted"), // invalid enum
      user: obj({ age: num(30), email: str("a@b.com") }),
      orders: arr([]),
    });
    const diagnostics = validate(context, schema);
    expect(diagnostics.length).toBe(3);
    expect(diagnostics.some((d) => d.path === "price")).toBe(true);
    expect(diagnostics.some((d) => d.path === "name")).toBe(true);
    expect(diagnostics.some((d) => d.path === "status")).toBe(true);
  });
});
