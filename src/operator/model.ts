import type { Operator } from "../ast/model";
import type { TypeExpression } from "../type-system/type-expression";
import type { Value, ValueType } from "../type-system/model";
import type { Result } from "../evaluator/model";

export type OperandType = ValueType | "*";

export interface OperatorDeclaration {
  name: string;
  operators: Operator[];
  operands: OperandType[];
  returnType: TypeExpression;
}

export interface OperatorDefinition extends OperatorDeclaration {
  execute: (operator: Operator, operands: Value[]) => Result<Value>;
  inferOperands?: (operandTypes: TypeExpression[]) => string | undefined;
}

export interface OperatorRegistry {
  register(selfType: ValueType, definitions: OperatorDefinition[]): void;
  lookup(operator: Operator, operandTypes: ValueType[]): OperatorDefinition | undefined;
}
