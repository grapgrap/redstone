import type { Registries } from "./registries.js";
import { registerBuiltinTypes } from "./type-system/builtins.js";
import { registerBuiltinOperators } from "./operator/builtins.js";
import { registerBuiltinFunctions } from "./function/builtins.js";
import { registerBuiltinConversions } from "./conversion/builtins.js";

export function registerBuiltins(registries: Registries): void {
  registerBuiltinTypes(registries.types);
  registerBuiltinOperators(registries.operators);
  registerBuiltinFunctions(registries.functions);
  registerBuiltinConversions(registries.conversions);
}
