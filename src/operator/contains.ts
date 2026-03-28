import type { OperatorDefinition } from "./model";
import type { Value } from "../type-system/model";
import { deepEqual } from "./equalable";
import { success } from "../evaluator/model";

export const StringContains: OperatorDefinition = {
  name: "contains",
  operators: ["contains"],
  operands: ["string", "string"],
  returnType: { type: "boolean" },
  execute: (_, operands) => {
    const left = operands[0] as { type: "string"; value: string };
    const right = operands[1] as { type: "string"; value: string };
    return success({ type: "boolean" as const, value: left.value.includes(right.value) });
  },
};

export const ArrayContains: OperatorDefinition = {
  name: "contains",
  operators: ["contains"],
  operands: ["array", "*"],
  returnType: { type: "boolean" },
  execute: (_, operands) => {
    const left = operands[0] as { type: "array"; items: Value[] };
    const right = operands[1]!;
    const found = left.items.some((item) => deepEqual(item, right));
    return success({ type: "boolean" as const, value: found });
  },
  inferOperands: (operandTypes) => {
    const leftType = operandTypes[0];
    const rightType = operandTypes[1];
    if (!leftType || !rightType) return undefined;

    const elementType = leftType.typeParameters?.[0];
    if (elementType && rightType.type !== elementType.type && rightType.type !== "unknown") {
      return `array<${elementType.type}> contains에 ${rightType.type}은 허용되지 않습니다`;
    }
    return undefined;
  },
};
