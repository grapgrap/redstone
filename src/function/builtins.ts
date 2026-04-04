import type { Value, ArrayValue, NumberValue } from "../type-system/model.js";
import type { LambdaNode } from "../ast/model.js";
import { concrete, typeVar, arrayOf, optional, lambda } from "../type-system/type-expression.js";
import { TRUE_VALUE, FALSE_VALUE } from "../type-system/constants.js";
import type { FunctionRegistry, FunctionDefinition, FunctionCallContext } from "./model.js";

// ---- helpers ----

function asArray(v: Value): ArrayValue {
  if (v.type !== "array") {
    throw new Error(`Expected array, got ${v.type}`);
  }
  return v;
}

function asNumber(v: Value): number {
  if (v.type !== "number") {
    throw new Error(`Expected number, got ${v.type}`);
  }
  return v.value;
}

function asLambda(ctx: FunctionCallContext, index: number): LambdaNode {
  const raw = ctx.rawArgs[index];
  if (raw === undefined || raw.type !== "lambda") {
    throw new Error(`Expected lambda at argument index ${String(index)}`);
  }
  return raw;
}

async function evaluateLambda(
  ctx: FunctionCallContext,
  lambda: LambdaNode,
  item: Value,
): Promise<Value> {
  const paramName = lambda.params[0];
  if (paramName === undefined) {
    throw new Error("Lambda must have at least one parameter");
  }
  return ctx.evaluateWithScope(lambda.body, { [paramName]: item });
}

// ---- builtin definitions ----

function filterDefinition(): FunctionDefinition {
  return {
    declaration: {
      name: "filter",
      signature: {
        typeParameters: ["T"],
        parameters: [arrayOf(typeVar("T")), lambda([typeVar("T")], concrete("boolean"))],
        returnType: arrayOf(typeVar("T")),
      },
    },
    implementation: {
      async execute(args: Value[], ctx: FunctionCallContext): Promise<Value> {
        const arr = asArray(args[0]!);
        const lam = asLambda(ctx, 1);
        const results: Value[] = [];

        for (const item of arr.value.items) {
          const result = await evaluateLambda(ctx, lam, item);
          if (result.type === "boolean" && result.value === true) {
            results.push(item);
          }
        }

        return { type: "array", value: { items: results } };
      },
    },
  };
}

function mapDefinition(): FunctionDefinition {
  return {
    declaration: {
      name: "map",
      signature: {
        typeParameters: ["T", "U"],
        parameters: [arrayOf(typeVar("T")), lambda([typeVar("T")], typeVar("U"))],
        returnType: arrayOf(typeVar("U")),
      },
    },
    implementation: {
      async execute(args: Value[], ctx: FunctionCallContext): Promise<Value> {
        const arr = asArray(args[0]!);
        const lam = asLambda(ctx, 1);
        const results: Value[] = [];

        for (const item of arr.value.items) {
          const result = await evaluateLambda(ctx, lam, item);
          results.push(result);
        }

        return { type: "array", value: { items: results } };
      },
    },
  };
}

function sumDefinition(): FunctionDefinition {
  return {
    declaration: {
      name: "sum",
      signature: {
        typeParameters: [],
        parameters: [arrayOf(concrete("number"))],
        returnType: concrete("number"),
      },
    },
    implementation: {
      execute(args: Value[]): Value {
        const arr = asArray(args[0]!);
        let total = 0;

        for (const item of arr.value.items) {
          total += asNumber(item);
        }

        return { type: "number", value: total } satisfies NumberValue;
      },
    },
  };
}

function anyDefinition(): FunctionDefinition {
  return {
    declaration: {
      name: "any",
      signature: {
        typeParameters: ["T"],
        parameters: [arrayOf(typeVar("T")), lambda([typeVar("T")], concrete("boolean"))],
        returnType: concrete("boolean"),
      },
    },
    implementation: {
      async execute(args: Value[], ctx: FunctionCallContext): Promise<Value> {
        const arr = asArray(args[0]!);
        const lam = asLambda(ctx, 1);

        for (const item of arr.value.items) {
          const result = await evaluateLambda(ctx, lam, item);
          if (result.type === "boolean" && result.value === true) {
            return TRUE_VALUE;
          }
        }

        return FALSE_VALUE;
      },
    },
  };
}

function everyDefinition(): FunctionDefinition {
  return {
    declaration: {
      name: "every",
      signature: {
        typeParameters: ["T"],
        parameters: [arrayOf(typeVar("T")), lambda([typeVar("T")], concrete("boolean"))],
        returnType: concrete("boolean"),
      },
    },
    implementation: {
      async execute(args: Value[], ctx: FunctionCallContext): Promise<Value> {
        const arr = asArray(args[0]!);
        const lam = asLambda(ctx, 1);

        for (const item of arr.value.items) {
          const result = await evaluateLambda(ctx, lam, item);
          if (result.type !== "boolean" || result.value !== true) {
            return FALSE_VALUE;
          }
        }

        return TRUE_VALUE;
      },
    },
  };
}

function coalesceDefinition(): FunctionDefinition {
  return {
    declaration: {
      name: "coalesce",
      signature: {
        typeParameters: ["T"],
        parameters: [optional(typeVar("T")), typeVar("T")],
        returnType: typeVar("T"),
      },
    },
    implementation: {
      execute(args: Value[]): Value {
        const first = args[0] as Value | undefined;
        const second = args[1]!;

        if (first === undefined || first.type === "null") {
          return second;
        }

        return first;
      },
    },
  };
}

// ---- registration ----

export function registerBuiltinFunctions(registry: FunctionRegistry): void {
  registry.register(filterDefinition());
  registry.register(mapDefinition());
  registry.register(sumDefinition());
  registry.register(anyDefinition());
  registry.register(everyDefinition());
  registry.register(coalesceDefinition());
}
