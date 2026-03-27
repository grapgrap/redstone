import type {
  TypeRegistry,
  OperatorRegistry,
  FunctionRegistry,
  ConversionRegistry,
} from "../registry";
import { registerBuiltinTypes } from "./types";
import { NumberArithmetic, CurrencyArithmetic } from "./operators/arithmetic";
import { NumberComparable, CurrencyComparable } from "./operators/comparable";
import { Equalable } from "./operators/equalable";
import {
  BooleanLogical,
  BooleanNot,
  NullLogical,
  NullNot,
  BooleanNullLogical,
  NullBooleanLogical,
} from "./operators/logical";
import { Filter, Map, Sum, Any, Every, Coalesce, ToNumber, ToString } from "./functions";
import { BooleanToNumber, BooleanToString, NumberToString } from "./conversions";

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
  operators.register("currency", [CurrencyArithmetic, CurrencyComparable, Equalable]);
  operators.register("array", [Equalable]);
  operators.register("object", [Equalable]);

  functions.register(Filter, Map, Sum, Any, Every, Coalesce, ToNumber, ToString);

  conversions.register("boolean", [BooleanToNumber, BooleanToString]);
  conversions.register("number", [NumberToString]);
};
