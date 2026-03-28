import type { TypeRegistry } from "./type-system/model";
import type { OperatorRegistry } from "./operator/model";
import type { FunctionRegistry } from "./function/model";
import type { ConversionRegistry } from "./conversion/model";
import { registerBuiltinTypes } from "./type-system/builtins";
import { NumberArithmetic, NumberComparable } from "./operator/number";
import {
  CurrencyAddSubtract,
  CurrencyDivision,
  CurrencyModulo,
  CurrencyComparable,
  CurrencyNumberScale,
  NumberCurrencyScale,
  CurrencyNumberDivide,
} from "./operator/currency";
import { Equalable } from "./operator/equalable";
import {
  BooleanLogical,
  BooleanNot,
  NullLogical,
  NullNot,
  BooleanNullLogical,
  NullBooleanLogical,
} from "./operator/logical";
import { Filter, Map, Sum, Any, Every, Coalesce } from "./function/builtins";
import {
  BooleanToNumber,
  BooleanToString,
  NumberToString,
  StringToNumber,
  NumberToStringExplicit,
} from "./conversion/builtins";

export const registerBuiltins = (
  types: TypeRegistry,
  operators: OperatorRegistry,
  functions: FunctionRegistry,
  conversions: ConversionRegistry,
): void => {
  registerBuiltinTypes(types);

  operators.register("number", [NumberArithmetic, NumberComparable, Equalable]);
  operators.register("string", [Equalable]);
  operators.register("boolean", [Equalable, BooleanLogical, BooleanNot, BooleanNullLogical]);
  operators.register("null", [Equalable, NullLogical, NullNot, NullBooleanLogical]);
  operators.register("datetime", [Equalable]);
  operators.register("date", [Equalable]);
  operators.register("time", [Equalable]);
  operators.register("currency", [
    CurrencyAddSubtract,
    CurrencyDivision,
    CurrencyModulo,
    CurrencyComparable,
    Equalable,
    CurrencyNumberScale,
    NumberCurrencyScale,
    CurrencyNumberDivide,
  ]);
  operators.register("array", [Equalable]);
  operators.register("object", [Equalable]);

  functions.register(Filter, Map, Sum, Any, Every, Coalesce);

  conversions.register("boolean", [BooleanToNumber, BooleanToString]);
  conversions.register("number", [NumberToString, NumberToStringExplicit]);
  conversions.register("string", [StringToNumber]);
};
