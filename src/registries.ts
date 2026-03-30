import type { TypeRegistry } from "./type-system/registry.js";
import type { OperatorRegistry } from "./operator/model.js";
import type { FunctionRegistry } from "./function/model.js";
import type { ConversionRegistry } from "./conversion/model.js";
import { createTypeRegistry } from "./type-system/registry.js";
import { createOperatorRegistry } from "./operator/registry.js";
import { createFunctionRegistry } from "./function/registry.js";
import { createConversionRegistry } from "./conversion/registry.js";

export interface Registries {
  readonly types: TypeRegistry;
  readonly operators: OperatorRegistry;
  readonly functions: FunctionRegistry;
  readonly conversions: ConversionRegistry;
}

export function createRegistries(): Registries {
  return {
    types: createTypeRegistry(),
    operators: createOperatorRegistry(),
    functions: createFunctionRegistry(),
    conversions: createConversionRegistry(),
  };
}
