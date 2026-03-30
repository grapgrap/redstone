import type { TypeRegistry } from "../type-system/registry.js";
import type { Expression } from "./model.js";

export function isScalarLiteral(node: Expression, typeRegistry: TypeRegistry): boolean {
  return node.type === "literal" && typeRegistry.isLiteral(node.valueType);
}
