import { describe, it, expect } from "vitest";
import {
  createRegistries,
  registerBuiltins,
  typecheck,
  type Expression,
  type ContextSchema,
  type Registries,
} from "../index.js";

// ---- Helpers ----

const setup = () => {
  const registries = createRegistries();
  registerBuiltins(registries);
  return registries;
};

// ---- Test Schema ----

const schema: ContextSchema = {
  fields: [
    { kind: "scalar", name: "price", type: "number" },
    { kind: "scalar", name: "name", type: "string" },
    { kind: "scalar", name: "isActive", type: "boolean" },
    { kind: "scalar", name: "createdAt", type: "datetime" },
    { kind: "scalar", name: "optionalField", type: "number", optional: true },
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
    { kind: "enum", name: "status", values: ["active", "inactive"] },
    { kind: "scalar", name: "amount", type: "currency" },
  ],
};

// ================================================================
// 1. Structural Validation - Valid Nodes
// ================================================================

describe("Structural Validation - Valid Nodes", () => {
  it("valid literal node produces no diagnostics", () => {
    const registries = setup();
    const expr: Expression = { type: "literal", valueType: "number", value: 42 };
    expect(typecheck(expr, schema, registries)).toEqual([]);
  });

  it("valid identifier produces no diagnostics", () => {
    const registries = setup();
    const expr: Expression = { type: "identifier", name: "price" };
    expect(typecheck(expr, schema, registries)).toEqual([]);
  });

  it("valid access produces no diagnostics", () => {
    const registries = setup();
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "user" },
      property: "age",
    };
    expect(typecheck(expr, schema, registries)).toEqual([]);
  });

  it("valid operator produces no diagnostics", () => {
    const registries = setup();
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "literal", valueType: "number", value: 1 },
        { type: "literal", valueType: "number", value: 2 },
      ],
    };
    expect(typecheck(expr, schema, registries)).toEqual([]);
  });

  it("valid function call produces no diagnostics", () => {
    const registries = setup();
    const expr: Expression = {
      type: "function",
      name: "sum",
      parameters: [{ type: "identifier", name: "numbers" }],
    };
    // "numbers" is not in schema, so it will produce an unknown identifier diagnostic
    // Use a valid identifier instead
    const expr2: Expression = {
      type: "function",
      name: "coalesce",
      parameters: [
        { type: "identifier", name: "optionalField" },
        { type: "literal", valueType: "number", value: 0 },
      ],
    };
    expect(typecheck(expr2, schema, registries)).toEqual([]);
  });

  it("valid conversion produces no diagnostics", () => {
    const registries = setup();
    const expr: Expression = {
      type: "conversion",
      name: "toDate",
      source: { type: "identifier", name: "createdAt" },
    };
    expect(typecheck(expr, schema, registries)).toEqual([]);
  });

  it("valid lambda within function produces no diagnostics", () => {
    const registries = setup();
    const expr: Expression = {
      type: "function",
      name: "filter",
      parameters: [
        { type: "identifier", name: "orders" },
        {
          type: "lambda",
          params: ["order"],
          body: { type: "literal", valueType: "boolean", value: true },
        },
      ],
    };
    expect(typecheck(expr, schema, registries)).toEqual([]);
  });
});

// ================================================================
// 2. Structural Validation - Invalid Nodes
// ================================================================

describe("Structural Validation - Invalid Nodes", () => {
  it("literal with empty valueType produces diagnostic", () => {
    const registries = setup();
    const expr = { type: "literal", valueType: "", value: 42 } as Expression;
    const diagnostics = typecheck(expr, schema, registries);
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(diagnostics.some((d) => d.message.includes("non-empty valueType"))).toBe(true);
  });

  it("identifier with empty name produces diagnostic", () => {
    const registries = setup();
    const expr = { type: "identifier", name: "" } as Expression;
    const diagnostics = typecheck(expr, schema, registries);
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(diagnostics.some((d) => d.message.includes("non-empty name"))).toBe(true);
  });

  it("access with empty property produces diagnostic", () => {
    const registries = setup();
    const expr = {
      type: "access",
      object: { type: "identifier", name: "user" },
      property: "",
    } as Expression;
    const diagnostics = typecheck(expr, schema, registries);
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(diagnostics.some((d) => d.message.includes("non-empty property"))).toBe(true);
  });

  it("lambda at top level produces diagnostic", () => {
    const registries = setup();
    const expr: Expression = {
      type: "lambda",
      params: ["x"],
      body: { type: "identifier", name: "x" },
    };
    const diagnostics = typecheck(expr, schema, registries);
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(diagnostics.some((d) => d.message.includes("function arguments"))).toBe(true);
  });
});

// ================================================================
// 3. Registry Validation
// ================================================================

describe("Registry Validation", () => {
  it("unknown function name produces diagnostic", () => {
    const registries = setup();
    const expr: Expression = {
      type: "function",
      name: "nonExistentFunc",
      parameters: [{ type: "literal", valueType: "number", value: 1 }],
    };
    const diagnostics = typecheck(expr, schema, registries);
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(diagnostics.some((d) => d.message.includes("Unknown function"))).toBe(true);
  });

  it("function with wrong argument count produces diagnostic", () => {
    const registries = setup();
    const expr: Expression = {
      type: "function",
      name: "sum",
      parameters: [
        { type: "literal", valueType: "number", value: 1 },
        { type: "literal", valueType: "number", value: 2 },
        { type: "literal", valueType: "number", value: 3 },
      ],
    };
    const diagnostics = typecheck(expr, schema, registries);
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    const argCountDiag = diagnostics.find(
      (d) => d.message.includes("expects") && d.message.includes("got"),
    );
    expect(argCountDiag).toBeDefined();
    expect(argCountDiag!.message).toContain("1");
    expect(argCountDiag!.message).toContain("3");
  });

  it("unknown conversion name produces diagnostic", () => {
    const registries = setup();
    const expr: Expression = {
      type: "conversion",
      name: "toFoo",
      source: { type: "literal", valueType: "string", value: "hello" },
    };
    const diagnostics = typecheck(expr, schema, registries);
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(diagnostics.some((d) => d.message.includes("Unknown conversion"))).toBe(true);
  });
});

// ================================================================
// 4. Type Inference
// ================================================================

describe("Type Inference", () => {
  it("unknown identifier produces error diagnostic", () => {
    const registries = setup();
    const expr: Expression = { type: "identifier", name: "unknownField" };
    const diagnostics = typecheck(expr, schema, registries);
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(diagnostics.some((d) => d.message.includes("Unknown identifier"))).toBe(true);
  });

  it('operator type mismatch "price + name" produces error diagnostic', () => {
    const registries = setup();
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "identifier", name: "price" },
        { type: "identifier", name: "name" },
      ],
    };
    const diagnostics = typecheck(expr, schema, registries);
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(
      diagnostics.some((d) => d.category === "error" && d.message.includes("No operator")),
    ).toBe(true);
  });

  it("conversion with wrong source type produces diagnostic", () => {
    const registries = setup();
    const expr: Expression = {
      type: "conversion",
      name: "toDate",
      source: { type: "identifier", name: "name" },
    };
    const diagnostics = typecheck(expr, schema, registries);
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(
      diagnostics.some(
        (d) =>
          d.category === "error" &&
          d.message.includes("expects source type") &&
          d.message.includes("datetime") &&
          d.message.includes("string"),
      ),
    ).toBe(true);
  });
});

// ================================================================
// 5. Diagnostic Collection (All errors collected)
// ================================================================

describe("Diagnostic Collection", () => {
  it("expression with multiple errors returns all diagnostics", () => {
    const registries = setup();
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "identifier", name: "" } as Expression,
        {
          type: "function",
          name: "doesNotExist",
          parameters: [{ type: "literal", valueType: "number", value: 1 }],
        },
      ],
    };
    const diagnostics = typecheck(expr, schema, registries);
    expect(diagnostics.length).toBeGreaterThanOrEqual(2);
    expect(diagnostics.some((d) => d.message.includes("non-empty name"))).toBe(true);
    expect(diagnostics.some((d) => d.message.includes("Unknown function"))).toBe(true);
  });

  it("filter lambda parameter accesses element field without errors", () => {
    const registries = setup();
    // filter(orders, order => order.total > 0)
    // orders is array<object{total: number}>
    // T should bind to element type, so order.total should resolve to number
    const expr: Expression = {
      type: "function",
      name: "filter",
      parameters: [
        { type: "identifier", name: "orders" },
        {
          type: "lambda",
          params: ["order"],
          body: {
            type: "operator",
            operator: ">",
            operands: [
              {
                type: "access",
                object: { type: "identifier", name: "order" },
                property: "total",
              },
              { type: "literal", valueType: "number", value: 0 },
            ],
          },
        },
      ],
    };
    expect(typecheck(expr, schema, registries)).toEqual([]);
  });

  it("map lambda parameter type is correctly inferred from array element", () => {
    const registries = setup();
    // map(orders, order => order.total)
    // T binds to element type, so order.total should resolve to number
    const expr: Expression = {
      type: "function",
      name: "map",
      parameters: [
        { type: "identifier", name: "orders" },
        {
          type: "lambda",
          params: ["order"],
          body: {
            type: "access",
            object: { type: "identifier", name: "order" },
            property: "total",
          },
        },
      ],
    };
    expect(typecheck(expr, schema, registries)).toEqual([]);
  });

  it("deeply nested errors are all collected", () => {
    const registries = setup();
    const expr: Expression = {
      type: "access",
      object: {
        type: "function",
        name: "bogusFunc",
        parameters: [
          {
            type: "conversion",
            name: "bogusConv",
            source: { type: "literal", valueType: "number", value: 1 },
          },
        ],
      },
      property: "result",
    };
    const diagnostics = typecheck(expr, schema, registries);
    expect(diagnostics.some((d) => d.message.includes("Unknown function"))).toBe(true);
    expect(diagnostics.some((d) => d.message.includes("Unknown conversion"))).toBe(true);
  });
});
