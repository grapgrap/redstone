import type {
  Value,
  NumberValue,
  StringValue,
  BooleanValue,
  CurrencyValue,
  DateValue,
  TimeValue,
  DatetimeValue,
  ArrayValue,
  ObjectValue,
} from "../type-system/model.js";
import type { OperatorRegistry, OperatorDefinition } from "./model.js";

// ---- Helpers ----

function def(
  operator: string,
  operands: readonly string[],
  returnType: string,
  execute: (operands: Value[]) => Value,
): OperatorDefinition {
  return {
    declaration: { operator, operands, returnType },
    implementation: { execute },
  };
}

function num(v: Value): number {
  return (v as NumberValue).value;
}

function str(v: Value): string {
  return (v as StringValue).value;
}

function bool(v: Value): boolean {
  return (v as BooleanValue).value;
}

function curr(v: Value): CurrencyValue["value"] {
  return (v as CurrencyValue).value;
}

function mkNum(n: number): NumberValue {
  return { type: "number", value: n };
}

function mkStr(s: string): StringValue {
  return { type: "string", value: s };
}

function mkBool(b: boolean): BooleanValue {
  return { type: "boolean", value: b };
}

function mkCurr(amount: number, code: string): CurrencyValue {
  return { type: "currency", value: { amount, code } };
}

function assertSameCurrency(a: CurrencyValue["value"], b: CurrencyValue["value"]): void {
  if (a.code !== b.code) {
    throw new Error(`Currency code mismatch: ${a.code} vs ${b.code}`);
  }
}

/** Extract the first operand (guaranteed present by declaration). */
function op0(ops: Value[]): Value {
  return ops[0]!;
}

/** Extract the second operand (guaranteed present by declaration). */
function op1(ops: Value[]): Value {
  return ops[1]!;
}

// ---- Deep Equality ----

export function deepEqual(a: Value, b: Value): boolean {
  if (a.type !== b.type) {
    return false;
  }

  switch (a.type) {
    case "number":
      return a.value === (b as NumberValue).value;
    case "string":
      return a.value === (b as StringValue).value;
    case "boolean":
      return a.value === (b as BooleanValue).value;
    case "null":
      return true;
    case "datetime":
      return a.value === (b as DatetimeValue).value;
    case "date":
      return (
        a.value.date === (b as DateValue).value.date &&
        a.value.timezone === (b as DateValue).value.timezone
      );
    case "time":
      return (
        a.value.time === (b as TimeValue).value.time &&
        a.value.timezone === (b as TimeValue).value.timezone
      );
    case "currency": {
      const bc = (b as CurrencyValue).value;
      return a.value.amount === bc.amount && a.value.code === bc.code;
    }
    case "array": {
      const ai = a.value.items;
      const bi = (b as ArrayValue).value.items;
      if (ai.length !== bi.length) return false;
      return ai.every((item, i) => deepEqual(item, bi[i]!));
    }
    case "object": {
      const ap = a.value.properties;
      const bp = (b as ObjectValue).value.properties;
      const aKeys = Object.keys(ap);
      const bKeys = Object.keys(bp);
      if (aKeys.length !== bKeys.length) return false;
      return aKeys.every((k) => k in bp && deepEqual(ap[k]!, bp[k]!));
    }
  }
}

// ---- Registration ----

export function registerBuiltinOperators(registry: OperatorRegistry): void {
  // -- Arithmetic (number, number) → number --
  registry.register(
    def("+", ["number", "number"], "number", (ops) => mkNum(num(op0(ops)) + num(op1(ops)))),
  );
  registry.register(
    def("-", ["number", "number"], "number", (ops) => mkNum(num(op0(ops)) - num(op1(ops)))),
  );
  registry.register(
    def("*", ["number", "number"], "number", (ops) => mkNum(num(op0(ops)) * num(op1(ops)))),
  );
  registry.register(
    def("/", ["number", "number"], "number", (ops) => {
      if (num(op1(ops)) === 0) throw new Error("Division by zero");
      return mkNum(num(op0(ops)) / num(op1(ops)));
    }),
  );
  registry.register(
    def("%", ["number", "number"], "number", (ops) => {
      if (num(op1(ops)) === 0) throw new Error("Division by zero");
      return mkNum(num(op0(ops)) % num(op1(ops)));
    }),
  );

  // -- String concatenation --
  registry.register(
    def("+", ["string", "string"], "string", (ops) => mkStr(str(op0(ops)) + str(op1(ops)))),
  );

  // -- Currency arithmetic --
  registry.register(
    def("+", ["currency", "currency"], "currency", (ops) => {
      const a = curr(op0(ops));
      const b = curr(op1(ops));
      assertSameCurrency(a, b);
      return mkCurr(a.amount + b.amount, a.code);
    }),
  );
  registry.register(
    def("-", ["currency", "currency"], "currency", (ops) => {
      const a = curr(op0(ops));
      const b = curr(op1(ops));
      assertSameCurrency(a, b);
      return mkCurr(a.amount - b.amount, a.code);
    }),
  );
  registry.register(
    def("*", ["currency", "number"], "currency", (ops) => {
      const a = curr(op0(ops));
      return mkCurr(a.amount * num(op1(ops)), a.code);
    }),
  );
  registry.register(
    def("*", ["number", "currency"], "currency", (ops) => {
      const b = curr(op1(ops));
      return mkCurr(num(op0(ops)) * b.amount, b.code);
    }),
  );
  registry.register(
    def("/", ["currency", "number"], "currency", (ops) => {
      if (num(op1(ops)) === 0) throw new Error("Division by zero");
      const a = curr(op0(ops));
      return mkCurr(a.amount / num(op1(ops)), a.code);
    }),
  );
  registry.register(
    def("/", ["currency", "currency"], "number", (ops) => {
      const a = curr(op0(ops));
      const b = curr(op1(ops));
      assertSameCurrency(a, b);
      if (b.amount === 0) throw new Error("Division by zero");
      return mkNum(a.amount / b.amount);
    }),
  );

  // -- Comparison: == and != --
  const eqTypes = [
    "number",
    "string",
    "boolean",
    "null",
    "datetime",
    "date",
    "time",
    "currency",
  ] as const;

  for (const t of eqTypes) {
    registry.register(
      def("==", [t, t], "boolean", (ops) => {
        if (t === "currency") {
          const a = curr(op0(ops));
          const b = curr(op1(ops));
          assertSameCurrency(a, b);
          return mkBool(a.amount === b.amount);
        }
        return mkBool(deepEqual(op0(ops), op1(ops)));
      }),
    );
    registry.register(
      def("!=", [t, t], "boolean", (ops) => {
        if (t === "currency") {
          const a = curr(op0(ops));
          const b = curr(op1(ops));
          assertSameCurrency(a, b);
          return mkBool(a.amount !== b.amount);
        }
        return mkBool(!deepEqual(op0(ops), op1(ops)));
      }),
    );
  }

  // -- Comparison: >, >=, <, <= --
  const ordTypes = ["number", "string", "datetime", "date", "time", "currency"] as const;

  function compareValues(a: Value, b: Value, t: string): number {
    switch (t) {
      case "number":
        return num(a) - num(b);
      case "string":
        return str(a) < str(b) ? -1 : str(a) > str(b) ? 1 : 0;
      case "datetime":
        return (a as DatetimeValue).value < (b as DatetimeValue).value
          ? -1
          : (a as DatetimeValue).value > (b as DatetimeValue).value
            ? 1
            : 0;
      case "date":
        return (a as DateValue).value.date < (b as DateValue).value.date
          ? -1
          : (a as DateValue).value.date > (b as DateValue).value.date
            ? 1
            : 0;
      case "time":
        return (a as TimeValue).value.time < (b as TimeValue).value.time
          ? -1
          : (a as TimeValue).value.time > (b as TimeValue).value.time
            ? 1
            : 0;
      case "currency": {
        const ac = curr(a);
        const bc = curr(b);
        assertSameCurrency(ac, bc);
        return ac.amount - bc.amount;
      }
      default:
        return 0;
    }
  }

  for (const t of ordTypes) {
    registry.register(
      def(">", [t, t], "boolean", (ops) => mkBool(compareValues(op0(ops), op1(ops), t) > 0)),
    );
    registry.register(
      def(">=", [t, t], "boolean", (ops) => mkBool(compareValues(op0(ops), op1(ops), t) >= 0)),
    );
    registry.register(
      def("<", [t, t], "boolean", (ops) => mkBool(compareValues(op0(ops), op1(ops), t) < 0)),
    );
    registry.register(
      def("<=", [t, t], "boolean", (ops) => mkBool(compareValues(op0(ops), op1(ops), t) <= 0)),
    );
  }

  // -- Container equality --
  registry.register(
    def("==", ["array", "array"], "boolean", (ops) => mkBool(deepEqual(op0(ops), op1(ops)))),
  );
  registry.register(
    def("!=", ["array", "array"], "boolean", (ops) => mkBool(!deepEqual(op0(ops), op1(ops)))),
  );
  registry.register(
    def("==", ["object", "object"], "boolean", (ops) => mkBool(deepEqual(op0(ops), op1(ops)))),
  );
  registry.register(
    def("!=", ["object", "object"], "boolean", (ops) => mkBool(!deepEqual(op0(ops), op1(ops)))),
  );

  // -- Logical --
  registry.register(
    def("and", ["boolean", "boolean"], "boolean", (ops) =>
      mkBool(bool(op0(ops)) && bool(op1(ops))),
    ),
  );
  registry.register(
    def("or", ["boolean", "boolean"], "boolean", (ops) => mkBool(bool(op0(ops)) || bool(op1(ops)))),
  );
  registry.register(def("not", ["boolean"], "boolean", (ops) => mkBool(!bool(op0(ops)))));

  // -- Contains --
  registry.register(
    def("contains", ["string", "string"], "boolean", (ops) =>
      mkBool(str(op0(ops)).includes(str(op1(ops)))),
    ),
  );

  const arrayContainsTypes = ["string", "number", "boolean"] as const;
  for (const t of arrayContainsTypes) {
    registry.register(
      def("contains", ["array", t], "boolean", (ops) => {
        const items = (op0(ops) as ArrayValue).value.items;
        return mkBool(items.some((item) => deepEqual(item, op1(ops))));
      }),
    );
  }
}
