import { describe, it, expect } from "vitest";
import {
  createRegistries,
  registerBuiltins,
  validate,
  infer,
  type Expression,
  type ContextSchema,
  type Registries,
} from "../index.js";

// ---- Helpers ----

function setup() {
  const registries = createRegistries();
  registerBuiltins(registries);
  return registries;
}

function validatorDeps(registries: Registries, schema?: ContextSchema) {
  return {
    typeRegistry: registries.types,
    operatorRegistry: registries.operators,
    functionRegistry: registries.functions,
    conversionRegistry: registries.conversions,
    schema,
  };
}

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
    const diagnostics = validate(expr, validatorDeps(registries));
    expect(diagnostics).toEqual([]);
  });

  it("valid identifier produces no diagnostics", () => {
    const registries = setup();
    const expr: Expression = { type: "identifier", name: "price" };
    const diagnostics = validate(expr, validatorDeps(registries));
    expect(diagnostics).toEqual([]);
  });

  it("valid access produces no diagnostics", () => {
    const registries = setup();
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "user" },
      property: "age",
    };
    const diagnostics = validate(expr, validatorDeps(registries));
    expect(diagnostics).toEqual([]);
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
    const diagnostics = validate(expr, validatorDeps(registries));
    expect(diagnostics).toEqual([]);
  });

  it("valid function call produces no diagnostics", () => {
    const registries = setup();
    const expr: Expression = {
      type: "function",
      name: "sum",
      parameters: [{ type: "identifier", name: "numbers" }],
    };
    const diagnostics = validate(expr, validatorDeps(registries));
    expect(diagnostics).toEqual([]);
  });

  it("valid conversion produces no diagnostics", () => {
    const registries = setup();
    const expr: Expression = {
      type: "conversion",
      name: "toDate",
      source: { type: "identifier", name: "createdAt" },
    };
    const diagnostics = validate(expr, validatorDeps(registries));
    expect(diagnostics).toEqual([]);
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
          body: {
            type: "operator",
            operator: ">",
            operands: [
              {
                type: "access",
                object: { type: "identifier", name: "order" },
                property: "total",
              },
              { type: "literal", valueType: "number", value: 100 },
            ],
          },
        },
      ],
    };
    const diagnostics = validate(expr, validatorDeps(registries));
    expect(diagnostics).toEqual([]);
  });
});

// ================================================================
// 2. Structural Validation - Invalid Nodes
// ================================================================

describe("Structural Validation - Invalid Nodes", () => {
  it("literal with empty valueType produces diagnostic", () => {
    const registries = setup();
    const expr = { type: "literal", valueType: "", value: 42 } as Expression;
    const diagnostics = validate(expr, validatorDeps(registries));
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(diagnostics.some((d) => d.message.includes("non-empty valueType"))).toBe(true);
  });

  it("identifier with empty name produces diagnostic", () => {
    const registries = setup();
    const expr = { type: "identifier", name: "" } as Expression;
    const diagnostics = validate(expr, validatorDeps(registries));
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
    const diagnostics = validate(expr, validatorDeps(registries));
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(diagnostics.some((d) => d.message.includes("non-empty property"))).toBe(true);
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
    const diagnostics = validate(expr, validatorDeps(registries));
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(diagnostics.some((d) => d.message.includes("Unknown function"))).toBe(true);
  });

  it("function with wrong argument count produces diagnostic", () => {
    const registries = setup();
    // sum expects 1 argument (array<number>), we pass 3
    const expr: Expression = {
      type: "function",
      name: "sum",
      parameters: [
        { type: "literal", valueType: "number", value: 1 },
        { type: "literal", valueType: "number", value: 2 },
        { type: "literal", valueType: "number", value: 3 },
      ],
    };
    const diagnostics = validate(expr, validatorDeps(registries));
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
    const diagnostics = validate(expr, validatorDeps(registries));
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(diagnostics.some((d) => d.message.includes("Unknown conversion"))).toBe(true);
  });
});

// ================================================================
// 4. Type Inference (with schema)
// ================================================================

describe("Type Inference", () => {
  it('identifier "price" infers to "number"', () => {
    const registries = setup();
    const expr: Expression = { type: "identifier", name: "price" };
    const deps = {
      typeRegistry: registries.types,
      operatorRegistry: registries.operators,
      functionRegistry: registries.functions,
      conversionRegistry: registries.conversions,
      schema,
    };
    const result = infer(expr, deps);
    expect(result.type).toBe("number");
    expect(result.diagnostics).toEqual([]);
  });

  it('access "user.age" infers to "number"', () => {
    const registries = setup();
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "user" },
      property: "age",
    };
    const deps = {
      typeRegistry: registries.types,
      operatorRegistry: registries.operators,
      functionRegistry: registries.functions,
      conversionRegistry: registries.conversions,
      schema,
    };
    const result = infer(expr, deps);
    expect(result.type).toBe("number");
    expect(result.diagnostics).toEqual([]);
  });

  it("unknown identifier produces error diagnostic", () => {
    const registries = setup();
    const expr: Expression = { type: "identifier", name: "unknownField" };
    const deps = {
      typeRegistry: registries.types,
      operatorRegistry: registries.operators,
      functionRegistry: registries.functions,
      conversionRegistry: registries.conversions,
      schema,
    };
    const result = infer(expr, deps);
    expect(result.type).toBeNull();
    expect(result.diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(result.diagnostics.some((d) => d.message.includes("Unknown identifier"))).toBe(true);
  });

  it('operator "price + 1" infers to "number"', () => {
    const registries = setup();
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "identifier", name: "price" },
        { type: "literal", valueType: "number", value: 1 },
      ],
    };
    const deps = {
      typeRegistry: registries.types,
      operatorRegistry: registries.operators,
      functionRegistry: registries.functions,
      conversionRegistry: registries.conversions,
      schema,
    };
    const result = infer(expr, deps);
    expect(result.type).toBe("number");
    expect(result.diagnostics).toEqual([]);
  });

  it('operator "price > 10" infers to "boolean"', () => {
    const registries = setup();
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        { type: "identifier", name: "price" },
        { type: "literal", valueType: "number", value: 10 },
      ],
    };
    const deps = {
      typeRegistry: registries.types,
      operatorRegistry: registries.operators,
      functionRegistry: registries.functions,
      conversionRegistry: registries.conversions,
      schema,
    };
    const result = infer(expr, deps);
    expect(result.type).toBe("boolean");
    expect(result.diagnostics).toEqual([]);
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
    const deps = {
      typeRegistry: registries.types,
      operatorRegistry: registries.operators,
      functionRegistry: registries.functions,
      conversionRegistry: registries.conversions,
      schema,
    };
    const result = infer(expr, deps);
    expect(result.diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(
      result.diagnostics.some((d) => d.category === "error" && d.message.includes("No operator")),
    ).toBe(true);
  });

  it('"isActive and true" infers to "boolean"', () => {
    const registries = setup();
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        { type: "identifier", name: "isActive" },
        { type: "literal", valueType: "boolean", value: true },
      ],
    };
    const deps = {
      typeRegistry: registries.types,
      operatorRegistry: registries.operators,
      functionRegistry: registries.functions,
      conversionRegistry: registries.conversions,
      schema,
    };
    const result = infer(expr, deps);
    expect(result.type).toBe("boolean");
    expect(result.diagnostics).toEqual([]);
  });

  it('conversion "toDate(createdAt)" infers to "date"', () => {
    const registries = setup();
    const expr: Expression = {
      type: "conversion",
      name: "toDate",
      source: { type: "identifier", name: "createdAt" },
    };
    const deps = {
      typeRegistry: registries.types,
      operatorRegistry: registries.operators,
      functionRegistry: registries.functions,
      conversionRegistry: registries.conversions,
      schema,
    };
    const result = infer(expr, deps);
    expect(result.type).toBe("date");
    expect(result.diagnostics).toEqual([]);
  });

  it("conversion with wrong source type produces diagnostic", () => {
    const registries = setup();
    // toDate expects source type "datetime", but we pass "name" which is "string"
    const expr: Expression = {
      type: "conversion",
      name: "toDate",
      source: { type: "identifier", name: "name" },
    };
    const deps = {
      typeRegistry: registries.types,
      operatorRegistry: registries.operators,
      functionRegistry: registries.functions,
      conversionRegistry: registries.conversions,
      schema,
    };
    const result = infer(expr, deps);
    expect(result.diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(
      result.diagnostics.some(
        (d) =>
          d.category === "error" &&
          d.message.includes("expects source type") &&
          d.message.includes("datetime") &&
          d.message.includes("string"),
      ),
    ).toBe(true);
  });

  it('access on structured type "amount.code" infers to "string"', () => {
    const registries = setup();
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "amount" },
      property: "code",
    };
    const deps = {
      typeRegistry: registries.types,
      operatorRegistry: registries.operators,
      functionRegistry: registries.functions,
      conversionRegistry: registries.conversions,
      schema,
    };
    const result = infer(expr, deps);
    expect(result.type).toBe("string");
    expect(result.diagnostics).toEqual([]);
  });
});

// ================================================================
// 5. Diagnostic Collection (All errors collected)
// ================================================================

describe("Diagnostic Collection", () => {
  it("expression with multiple errors returns all diagnostics", () => {
    const registries = setup();
    // Operator with two invalid children: empty identifier name + unknown function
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
    const diagnostics = validate(expr, validatorDeps(registries));
    // Should have at least 2 diagnostics: empty identifier name + unknown function
    expect(diagnostics.length).toBeGreaterThanOrEqual(2);
    expect(diagnostics.some((d) => d.message.includes("non-empty name"))).toBe(true);
    expect(diagnostics.some((d) => d.message.includes("Unknown function"))).toBe(true);
  });

  it("deeply nested errors are all collected", () => {
    const registries = setup();
    // access -> function (unknown) -> conversion (unknown)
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
    const diagnostics = validate(expr, validatorDeps(registries));
    expect(diagnostics.some((d) => d.message.includes("Unknown function"))).toBe(true);
    expect(diagnostics.some((d) => d.message.includes("Unknown conversion"))).toBe(true);
  });
});
