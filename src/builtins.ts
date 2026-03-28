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
import { DatetimeComparable, DateComparable, TimeComparable } from "./operator/date";
import {
  BooleanLogical,
  BooleanNot,
  NullLogical,
  NullNot,
  BooleanNullLogical,
  NullBooleanLogical,
} from "./operator/logical";
import { Filter, Map, Sum, Any, Every, Coalesce } from "./function/builtins";
import { DatetimeToDate, DatetimeToTime } from "./conversion/builtins";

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
  operators.register("datetime", [Equalable, DatetimeComparable]);
  operators.register("date", [Equalable, DateComparable]);
  operators.register("time", [Equalable, TimeComparable]);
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

  conversions.register("datetime", [DatetimeToDate, DatetimeToTime]);
};
