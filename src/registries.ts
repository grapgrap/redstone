import type { TypeRegistry } from "./type-system/model";
import type { OperatorRegistry } from "./operator/model";
import type { FunctionRegistry } from "./function/model";
import type { ConversionRegistry } from "./conversion/model";
import { createTypeRegistry } from "./type-system/registry";
import { createOperatorRegistry } from "./operator/registry";
import { createFunctionRegistry } from "./function/registry";
import { createConversionRegistry } from "./conversion/registry";

export interface Registries {
  types: TypeRegistry;
  operators: OperatorRegistry;
  functions: FunctionRegistry;
  conversions: ConversionRegistry;
}

export const createRegistries = (): Registries => ({
  types: createTypeRegistry(),
  operators: createOperatorRegistry(),
  functions: createFunctionRegistry(),
  conversions: createConversionRegistry(),
});
