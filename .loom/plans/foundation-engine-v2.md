# 기초 엔진 구현 v2

## 설계 방침

- 각 컨셉(operator, function, conversion)이 **자기 특성을 반영한 고유한 모양**을 가진다
- 컨셉 간 관계는 **인터페이스 공유**로 드러낸다 — `{ type: "..." }` 패턴, TypeExpression, Result
- 컨셉마다 새 패턴을 만들지 않는다 — 공유 어휘 위에서 각자의 특성만 추가한다
- 인터페이스를 먼저 확정하고 구현한다
- 화살표 함수 + 명시적 리턴 타입
- **이 플랜의 범위**: 정적 분석 스택 (타입 → AST → 레지스트리 → schema → validator)
- **다음 플랜의 범위**: 런타임 스택 (context → evaluator → 값 유틸리티 → 통합 테스트)

## `{ type: "..." }` — 프로젝트 전체의 공유 어휘

값, 타입 표현식, 스키마 필드, 추론 결과가 **동일한 패턴**을 따른다.
컨셉 간 변환 비용이 없다.

```
Value          : { type: "number",   value: 42 }
TypeExpression : { type: "number" }
SchemaField    : { type: "number",   optional: true }
InferredType   : { type: "number" }

TypeExpression : { type: "array",    typeParameters: [{ type: "T" }] }
SchemaField    : { type: "array",    typeParameters: [{ type: "number" }] }
InferredType   : { type: "optional", typeParameters: [{ type: "number" }] }
```

## 핵심 구조

```
  TypeRegistry ◀── TypeDefinition (타입 구조 정의)
  OperatorRegistry ◀── OperatorDefinition
  FunctionRegistry ◀── FunctionDefinition
  ConversionRegistry ◀── ConversionDefinition
        │   │   │   │
        ▼   ▼   ▼   ▼
      Schema (type 참조) ──→ TypeRegistry로 구조 해석
        │
        ▼
      Validator (정적 분석) ─── 이 플랜의 범위
      ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─
      Evaluator (런타임)   ─── 다음 플랜의 범위
```

## 각 컨셉의 고유한 모양

세 컨셉은 각자의 특성을 반영한 인터페이스를 가진다.
공유하는 것: TypeExpression(반환 타입), Result(실행 결과), Value(피연산자/인자).

```
Operator                    Function                     Conversion
─────────────────────       ─────────────────────        ─────────────────────
OperatorDefinition          FunctionDefinition           ConversionDefinition
  name                        name                         targetType
  operators: [...]            signature                    convert(value) → Value
  operands: [...]               typeParameters
  returnType                    parameters
  execute(op, operands)         returns
    → Result<Value>           execute(params, evalLambda)
                                → Result<Value>
```

## 의존관계 그래프

```
T1 값 타입 ──┬──→ T2 타입 표현식
             │         │
             ├─────────┼──→ T3 AST 노드 ──→ T4 Result + Diagnostic
             │         │         │
             │    ┌────┴─────────┘
             │    ▼
             │  T5 OperatorDefinition
             │    │
             │    ▼
             │  T6 TypeRegistry
             │  T7 OperatorRegistry
             │  T8 FunctionRegistry
             │  T9 ConversionRegistry
             │    │
             │    ▼
             │  T10 내장 타입 등록
             │  T11 내장 연산자 구현
             │  T12 내장 함수 정의
             │  T13 내장 형변환 정의
             │    │
             ├────┘
             ▼
          T14 Schema
             │
             ▼
          T15 Validator 구조 검증
          T16 Validator 타입 추론 코어
          T17 Validator 함수 타입 추론
          T18 Validator optional 처리
```

## 파일 구조

```
src/
  type-system/
    values/
      scalars.ts            — 스칼라 8종
      containers.ts         — 컨테이너 2종, Value, ValueType
      index.ts
    type-expression.ts      — TypeExpression, typeVar, arrayOf, optional, union, lambda
  ast/
    accessors.ts            — IdentifierNode, AccessNode, IndexNode
    operators.ts            — 의미적 분류 + 통합 OperatorNode
    functions.ts            — FunctionNode, LambdaNode
    expression.ts           — Expression union
    index.ts
  result.ts                 — Result<T> (operator, function, evaluator 공유)
  registry/
    type.ts                 — TypeDefinition, TypeRegistry
    operator.ts             — OperatorDefinition, OperatorRegistry
    function.ts             — FunctionDefinition, FunctionSignature, FunctionRegistry
    conversion.ts           — ConversionDefinition, ConversionRegistry
    index.ts
  schema/
    schema.ts               — ContextSchema, SchemaField
    index.ts
  validator/
    diagnostic.ts           — Diagnostic
    validator.ts            — validate()
    infer.ts                — infer()
    index.ts
  builtins/
    types.ts                — registerBuiltinTypes()
    operators/
      arithmetic.ts         — ArithmeticDefinition, NumberArithmetic, CurrencyArithmetic
      comparable.ts         — ComparableDefinition, NumberComparable, CurrencyComparable
      equalable.ts          — EqualableDefinition, Equalable
      logical.ts            — LogicalDefinition, BooleanLogical, NullLogical
    functions.ts            — Filter, Map, Sum, Any, Every, Coalesce, ToNumber, ToString
    conversions.ts          — ToNumber, ToString
    index.ts                — registerBuiltins()
  index.ts                  — 공개 API
```

---

## Phase 1: 타입 기반

프로젝트 전체의 공유 어휘. 순수 타입 정의, 동작 없음.

### T1. 값 타입 정의

**파일**: `src/type-system/values/scalars.ts`, `containers.ts`, `index.ts`

**산출물**:

```typescript
// — scalars.ts —

interface StringValue   { type: "string";   value: string }
interface NumberValue   { type: "number";   value: number }
interface BooleanValue  { type: "boolean";  value: boolean }
interface NullValue     { type: "null" }
interface DatetimeValue { type: "datetime"; value: string }

interface DateValue     { type: "date";     value: { date: string; timezone: string } }
interface TimeValue     { type: "time";     value: { time: string; timezone: string } }
interface CurrencyValue { type: "currency"; value: { amount: number; code: string } }

type ScalarValue =
  | StringValue | NumberValue | BooleanValue | NullValue
  | DatetimeValue | DateValue | TimeValue | CurrencyValue

// — containers.ts —

interface ArrayValue  { type: "array";  items: Value[] }
interface ObjectValue { type: "object"; properties: Record<string, Value> }

type ContainerValue = ArrayValue | ObjectValue
type Value = ScalarValue | ContainerValue
type ValueType = Value["type"]
```

**검증**: `ValueType`이 10종 리터럴 유니언인지 확인.

---

### T2. 타입 표현식

**파일**: `src/type-system/type-expression.ts`

**의존**: T1

**산출물**:

```typescript
interface TypeExpression {
  type: string
  typeParameters?: TypeExpression[]
  parameters?: TypeExpression[]       // lambda 전용
  returns?: TypeExpression            // lambda 전용
}

// ─── 헬퍼 ──────────────────────────────────────

const typeVar = (name: string): TypeExpression =>
  ({ type: name })

const arrayOf = (element: TypeExpression): TypeExpression =>
  ({ type: "array", typeParameters: [element] })

const optional = (inner: TypeExpression): TypeExpression =>
  ({ type: "optional", typeParameters: [inner] })

const lambda = (parameters: TypeExpression[], returns: TypeExpression): TypeExpression =>
  ({ type: "lambda", parameters, returns })
```

**typeVar 사용 예시**:

```typescript
const T = typeVar("T")
const U = typeVar("U")

// filter<T>: (array<T>, (T) → boolean) → array<T>
{
  typeParameters: ["T"],
  parameters: [arrayOf(T), lambda([T], { type: "boolean" })],
  returns: arrayOf(T)
}
```

**핵심**: `{ type: "number" }`가 곧 타입 참조. `typeVar("T")`는 `{ type: "T" }`의 가독성 헬퍼.

**검증**: filter, map, coalesce 시그니처가 헬퍼로 자연스럽게 표현되는가.

---

### T3. AST 노드 타입 정의

**파일**: `src/ast/` 하위

**의존**: T1

**산출물**:

```typescript
// — accessors.ts —
interface IdentifierNode { type: "identifier"; name: string }
interface AccessNode     { type: "access";     object: Expression; property: string }
interface IndexNode      { type: "index";      object: Expression; index: Expression }

// — operators.ts —

// 의미적 분류만 존재, 항수에 의한 구분 없음
type ArithmeticOperator = "+" | "-" | "*" | "/" | "%"
type ComparisonOperator = ">" | "<" | ">=" | "<=" | "==" | "!="
type LogicalOperator    = "and" | "or" | "not"
type SugarOperator      = "contains"

type Operator = ArithmeticOperator | ComparisonOperator | LogicalOperator | SugarOperator

// 통합 노드 — operands 배열로 항수를 자연스럽게 수용
interface OperatorNode {
  type: "operator"
  operator: Operator
  operands: Expression[]
}

// — functions.ts —
interface FunctionNode { type: "function"; name: string; params: Expression[] }
interface LambdaNode   { type: "lambda";   params: string[]; body: Expression }

// — expression.ts —
type Expression =
  | ScalarValue
  | IdentifierNode | AccessNode | IndexNode
  | OperatorNode
  | FunctionNode | LambdaNode
```

**검증**: 리터럴, access 체인, 연산자, 함수+lambda를 Expression으로 수기 검증.

---

### T4. Result + Diagnostic

**파일**: `src/result.ts`, `src/validator/diagnostic.ts`

**의존**: T3

Result는 operator의 execute, function의 execute, evaluator가 **공유**하는 인터페이스.

**산출물**:

```typescript
// — result.ts —
interface EvaluationError {
  category: string
  message: string
  node: Expression
}

interface Success<T> { ok: true;  value: T }
interface Failure    { ok: false; error: EvaluationError }
type Result<T> = Success<T> | Failure

const success = <T>(value: T): Success<T> => ({ ok: true, value })
const failure = (error: EvaluationError): Failure => ({ ok: false, error })

// — diagnostic.ts —
interface Diagnostic {
  category: string
  message: string
  node: Expression
}
```

---

### 🚧 검증 게이트 1

1. `{ type: "number" }`가 Value의 리터럴이자 TypeExpression의 타입 참조로 동일하게 작동하는가
2. `typeVar("T")`가 `{ type: "T" }`를 반환하고, 시그니처에서 자연스러운가
3. AST JSON이 Expression에 부합하는가 (통합 OperatorNode, FunctionNode.params)

---

## Phase 2: 레지스트리

각 컨셉이 자기 특성을 반영한 고유한 모양을 가진다.
공유: TypeExpression(반환 타입), Result(실행 결과), Value(피연산자/인자).

### T5. OperatorDefinition

**파일**: `src/registry/operator.ts`

**의존**: T1, T2, T4

**산출물**:

```typescript
interface OperatorDefinition {
  name: string
  operators: Operator[]
  operands: ValueType[]
  returnType: TypeExpression
  execute: (operator: Operator, operands: Value[]) => Result<Value>
}
```

**설계 메모**:
- 하나의 OperatorDefinition이 그룹 선언과 구현을 모두 포함한다
- `operands`는 이 정의가 처리하는 피연산자 타입 조합 (예: `["number", "number"]`, `["boolean"]`)
- `operands` 길이로 항수 결정 — 1이면 단항, 2이면 이항
- `Equalable`처럼 모든 타입에 재사용되는 정의는 `operands: []`로 선언하고, 등록 시 selfType으로 도출

---

### T6. TypeRegistry

**파일**: `src/registry/type.ts`

**의존**: T2

**산출물**:

```typescript
interface TypeDefinition {
  name: string
  fields?: Record<string, TypeExpression>
}

interface TypeRegistry {
  register(...definitions: TypeDefinition[]): void
  lookup(name: string): TypeDefinition | undefined
}

const createTypeRegistry = (): TypeRegistry => { ... }
```

**설계 메모**:
- 모든 타입(스칼라 포함)을 등록한다. 필드가 없는 타입은 `fields` 생략
- schema가 `{ type: "currency" }`로 참조하면, validator가 `typeRegistry.lookup("currency")`로 구조를 해석
- 커스텀 타입 확장 가능: 호스트가 `typeRegistry.register({ name: "address", fields: { ... } })`로 등록

**테스트**:
- 등록 후 이름으로 조회
- 필드 있는 타입 → fields 접근
- 필드 없는 타입 → fields undefined
- 미등록 타입 → undefined

---

### T7. OperatorRegistry

**파일**: `src/registry/operator.ts`에 추가

**의존**: T5

**산출물**:

```typescript
interface OperatorRegistry {
  register(selfType: ValueType, definitions: OperatorDefinition[]): void
  lookup(operator: Operator, operandTypes: ValueType[]): OperatorDefinition | undefined
}

const createOperatorRegistry = (): OperatorRegistry => { ... }
```

**등록 패턴**:

```typescript
const operators = createOperatorRegistry()
operators.register("number",   [NumberArithmetic, NumberComparable, Equalable])
operators.register("string",   [Equalable])
operators.register("currency", [CurrencyArithmetic, CurrencyComparable, Equalable])
operators.register("boolean",  [Equalable, BooleanLogical, BooleanNot])
operators.register("null",     [Equalable, NullLogical, NullNot])
```

**lookup 동작**:
- `lookup("+", ["number", "number"])` → NumberArithmetic
- `lookup("==", ["string", "string"])` → Equalable
- `lookup("not", ["boolean"])` → BooleanNot
- `lookup("+", ["string", "string"])` → undefined

**테스트**:
- 등록 후 조회 → 올바른 OperatorDefinition
- 미등록 조합 → undefined
- 단항 연산자 (not) → operandTypes 길이 1
- 같은 definition, 다른 타입 → 각각 반환

---

### T8. FunctionRegistry

**파일**: `src/registry/function.ts`

**의존**: T2, T3

**산출물**:

```typescript
interface FunctionSignature {
  typeParameters: string[]
  parameters: TypeExpression[]
  returns: TypeExpression
}

type EvaluateLambda = (lambda: LambdaNode, bindings: Record<string, Value>) => Result<Value>

interface FunctionDefinition {
  name: string
  signature: FunctionSignature
  execute: (
    params: ReadonlyArray<Value | LambdaNode>,
    evaluateLambda: EvaluateLambda
  ) => Result<Value>
}

interface FunctionRegistry {
  register(...definitions: FunctionDefinition[]): void
  lookup(name: string): FunctionDefinition | undefined
}

const createFunctionRegistry = (): FunctionRegistry => { ... }
```

**등록 패턴**:

```typescript
const functions = createFunctionRegistry()
functions.register(Filter, Map, Sum, Any, Every, Coalesce, ToNumber, ToString)
```

**테스트**:
- 등록 후 이름으로 조회
- 미등록 함수 → undefined

---

### T9. ConversionRegistry

**파일**: `src/registry/conversion.ts`

**의존**: T1

**산출물**:

```typescript
interface ConversionDefinition {
  targetType: ValueType
  convert: (value: Value) => Value
}

interface ConversionRegistry {
  register(sourceType: ValueType, definitions: ConversionDefinition[]): void
  lookup(sourceType: ValueType, targetType: ValueType): ConversionDefinition | undefined
}

const createConversionRegistry = (): ConversionRegistry => { ... }
```

**등록 패턴**:

```typescript
const conversions = createConversionRegistry()
conversions.register("boolean", [ToNumber, ToString])
conversions.register("number",  [ToString])
```

**테스트**:
- (source, target) 조회 성공/실패

---

### 🚧 검증 게이트 2

1. `typeRegistry.lookup("currency")?.fields?.amount` → `{ type: "number" }` 반환되는가
2. `operators.lookup("+", ["number", "number"])` → OperatorDefinition 반환, `returnType`이 TypeExpression
3. `functions.lookup("filter")` → FunctionDefinition, `signature`가 TypeExpression 기반
4. 네 레지스트리의 등록/조회 패턴이 각자의 특성을 반영하면서 일관되는가

---

## Phase 3: 내장 구현체

### T10. 내장 타입 등록

**파일**: `src/builtins/types.ts`

**의존**: T6

**산출물**:

```typescript
const registerBuiltinTypes = (types: TypeRegistry): void => {
  types.register(
    { name: "string" },
    { name: "number" },
    { name: "boolean" },
    { name: "null" },
    { name: "datetime" },
    { name: "date",     fields: { date: { type: "string" }, timezone: { type: "string" } } },
    { name: "time",     fields: { time: { type: "string" }, timezone: { type: "string" } } },
    { name: "currency", fields: { amount: { type: "number" }, code: { type: "string" } } },
    { name: "array" },
    { name: "object" },
  )
}
```

**테스트**: 구조체 타입 필드 조회, 스칼라 타입 필드 없음 확인.

---

### T11. 내장 연산자 구현

**파일**: `src/builtins/operators/arithmetic.ts`, `comparable.ts`, `equalable.ts`, `logical.ts`

**의존**: T5, T7

**Arithmetic**:

```typescript
const NumberArithmetic: OperatorDefinition = {
  name: "arithmetic",
  operators: ["+", "-", "*", "/", "%"],
  operands: ["number", "number"],
  returnType: { type: "number" },
  execute: (operator, operands) => { ... }
}

const CurrencyArithmetic: OperatorDefinition = {
  name: "arithmetic",
  operators: ["+", "-", "*", "/", "%"],
  operands: ["currency", "currency"],
  returnType: { type: "currency" },
  execute: (operator, operands) => { ... }  // 이종 통화 → failure
}
```

**Comparable**:

```typescript
const NumberComparable: OperatorDefinition = {
  name: "comparable",
  operators: [">", "<", ">=", "<="],
  operands: ["number", "number"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => { ... }
}

const CurrencyComparable: OperatorDefinition = {
  name: "comparable",
  operators: [">", "<", ">=", "<="],
  operands: ["currency", "currency"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => { ... }  // 이종 통화 → failure
}
```

**Equalable**:

```typescript
// 모든 타입에 재사용 — 등록 시 selfType으로 operands 도출
const Equalable: OperatorDefinition = {
  name: "equalable",
  operators: ["==", "!="],
  operands: [],
  returnType: { type: "boolean" },
  execute: (operator, operands) => { ... }
}
```

**Logical**:

```typescript
const BooleanLogical: OperatorDefinition = {
  name: "logical",
  operators: ["and", "or"],
  operands: ["boolean", "boolean"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => { ... }
}

const BooleanNot: OperatorDefinition = {
  name: "logical",
  operators: ["not"],
  operands: ["boolean"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => { ... }
}

const NullLogical: OperatorDefinition = {
  name: "logical",
  operators: ["and", "or"],
  operands: ["null", "null"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => { ... }
}

const NullNot: OperatorDefinition = {
  name: "logical",
  operators: ["not"],
  operands: ["null"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => { ... }
}

// cross-type
const BooleanNullLogical: OperatorDefinition = {
  name: "logical",
  operators: ["and", "or"],
  operands: ["boolean", "null"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => { ... }
}

const NullBooleanLogical: OperatorDefinition = {
  name: "logical",
  operators: ["and", "or"],
  operands: ["null", "boolean"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => { ... }
}
```

**등록 요약**:

```typescript
operators.register("number",   [NumberArithmetic, NumberComparable, Equalable])
operators.register("string",   [Equalable])
operators.register("boolean",  [Equalable, BooleanLogical, BooleanNot, BooleanNullLogical])
operators.register("null",     [Equalable, NullLogical, NullNot, NullBooleanLogical])
operators.register("datetime", [Equalable])
operators.register("date",     [Equalable])
operators.register("time",     [Equalable])
operators.register("currency", [CurrencyArithmetic, CurrencyComparable, Equalable])
operators.register("array",    [Equalable])
operators.register("object",   [Equalable])
```

**테스트**:
- number 산술 5종 + 0으로 나누기 → failure
- currency 산술: 동종 → 성공, 이종 → failure
- number/currency 비교
- 전 타입 동등 비교
- 논리: and/or/not, boolean/null 모든 조합
- null은 falsy

---

### T12. 내장 함수 정의

**파일**: `src/builtins/functions.ts`

**의존**: T8

**산출물**:

```typescript
const T = typeVar("T")
const U = typeVar("U")

const Filter: FunctionDefinition = {
  name: "filter",
  signature: {
    typeParameters: ["T"],
    parameters: [arrayOf(T), lambda([T], { type: "boolean" })],
    returns: arrayOf(T)
  },
  execute: (params, evaluateLambda) => { ... }
}

const Coalesce: FunctionDefinition = {
  name: "coalesce",
  signature: {
    typeParameters: ["T"],
    parameters: [optional(T), T],
    returns: T
  },
  execute: (params, evaluateLambda) => { ... }
}
```

| name | signature | 동작 |
|------|-----------|------|
| Filter | `<T>(array<T>, (T) → boolean) → array<T>` | 조건 충족 항목 |
| Map | `<T, U>(array<T>, (T) → U) → array<U>` | 항목 변환 |
| Sum | `(array<number>) → number` | 합계 |
| Any | `<T>(array<T>, (T) → boolean) → boolean` | 하나라도 true |
| Every | `<T>(array<T>, (T) → boolean) → boolean` | 모두 true |
| Coalesce | `<T>(optional<T>, T) → T` | null 대체 |
| ToNumber | `(string) → number` | 문자열→숫자 |
| ToString | `(number) → string` | 숫자→문자열 |

**테스트**: 각 signature가 TypeExpression 헬퍼로 올바르게 구성되는지.

---

### T13. 내장 형변환 정의

**파일**: `src/builtins/conversions.ts`

**의존**: T9

| source → target | 변환 규칙 |
|----------------|----------|
| boolean → number | true→1, false→0 |
| boolean → string | true→"true", false→"false" |
| number → string | String(value) |

**테스트**: 각 변환 정상 케이스.

---

### 🚧 검증 게이트 3

1. 내장 연산자가 OperatorRegistry에 등록되고 lookup으로 정확히 조회되는가
2. Equalable이 모든 타입에 재사용되는가
3. Filter의 signature에서 `typeVar`, `arrayOf`, `lambda` 헬퍼가 자연스럽게 조합되는가
4. 세 컨셉의 구현이 각자의 모양을 가지면서 TypeExpression과 Result를 공유하는가

---

## Phase 4: Schema

### T14. ContextSchema

**파일**: `src/schema/schema.ts`

**의존**: T2

SchemaField는 TypeExpression과 **같은 `{ type: "..." }` 패턴**을 따른다.
validator가 `field.type`으로 OperatorRegistry와 TypeRegistry를 **변환 없이** 직접 조회할 수 있다.

**산출물**:

```typescript
// ─── 스칼라 필드 ───────────────────────────────
// string, number, boolean, null, datetime, date, time, currency
interface ScalarSchemaField {
  type: ValueType
  optional?: boolean
}

// ─── 열거형 필드 ───────────────────────────────
interface EnumSchemaField {
  type: "enum"
  values: string[]
  optional?: boolean
}

// ─── 배열 필드 ─────────────────────────────────
interface ArraySchemaField {
  type: "array"
  items: SchemaField
  optional?: boolean
}

// ─── 객체 필드 ─────────────────────────────────
interface ObjectSchemaField {
  type: "object"
  properties: Record<string, SchemaField>
  optional?: boolean
}

type SchemaField =
  | ScalarSchemaField
  | EnumSchemaField
  | ArraySchemaField
  | ObjectSchemaField

interface ContextSchema {
  fields: Record<string, SchemaField>
}
```

**설계 메모**:
- 각 타입이 자기에게 필요한 필드만 가진다 — object만 properties, array만 items, enum만 values
- `{ type: "..." }` 패턴 유지 — validator가 `field.type`으로 OperatorRegistry를 직접 조회
- `optional?: boolean` 은 모든 필드 타입에 공통

**스키마 예시**:

```typescript
const schema: ContextSchema = {
  fields: {
    user: {
      type: "object",
      properties: {
        name: { type: "string" },
        age:  { type: "number", optional: true }
      }
    },
    orders: {
      type: "array",
      items: {
        type: "object",
        properties: {
          total:  { type: "currency" },
          status: { type: "enum", values: ["active", "cancelled"] },
          active: { type: "boolean" }
        }
      }
    }
  }
}
```

**테스트**: 필드 조회, 중첩 접근, array 요소 타입, optional 식별, enum 값 접근.

---

### 🚧 검증 게이트 4

1. `(schema.fields.orders as ArraySchemaField).items` → ObjectSchemaField → `properties.total.type` → `"currency"` → OperatorRegistry.lookup에 변환 없이 사용 가능
2. SchemaField의 discriminated union이 타입별 필드를 정확히 좁히는가
3. SchemaField와 TypeExpression의 `{ type: "..." }` 패턴 일관성

---

## Phase 5: Validator

validator는 **schema가 주입된 경우만** 고려한다.

### T15. Validator — 구조 검증

**파일**: `src/validator/validator.ts`

**의존**: T3, T4, T7, T8

**산출물**:

```typescript
const validate = (
  expression: Expression,
  schema: ContextSchema,
  types: TypeRegistry,
  operators: OperatorRegistry,
  functions: FunctionRegistry
): Diagnostic[] => { ... }
```

**구조 검증 규칙**:

| 대상 | 규칙 |
|------|------|
| 리터럴 | type에 맞는 value 구조 |
| identifier | name이 비어 있지 않은 문자열 |
| access | object 유효, property 비어 있지 않은 문자열 |
| index | object와 index 유효 |
| operator | 알려진 연산자, operands 수 일치 |
| function | FunctionRegistry에 존재, params 수 일치 |
| lambda | params 비어 있지 않은 문자열 배열, body 유효 |

모든 문제를 수집. 첫 에러에서 멈추지 않는다.

**테스트**: 유효 AST → 빈 배열, 미등록 함수/인자 불일치/복수 에러 수집.

---

### T16. Validator — 타입 추론 코어 (infer)

**파일**: `src/validator/infer.ts`

**의존**: T14, T15

추론 결과는 TypeExpression — 별도 타입 불필요.

**산출물**:

```typescript
const infer = (
  expression: Expression,
  schema: ContextSchema,
  types: TypeRegistry,
  operators: OperatorRegistry,
  functions: FunctionRegistry,
  diagnostics: Diagnostic[],
  scope?: Record<string, TypeExpression>
): TypeExpression => { ... }
```

**추론 규칙**:

| 노드 | 추론 |
|------|------|
| 리터럴 | `{ type: expression.type }` |
| identifier | schema.fields 조회. optional → `{ type: "optional", typeParameters: [...] }`. 미존재 → diagnostic |
| access | object 추론 → ObjectSchemaField이면 properties에서, 구조체이면 `types.lookup(typeName).fields`에서 조회 |
| index | object가 ArraySchemaField면 items |
| operator | `operators.lookup(op, operandTypes)` → `definition.returnType` |

**access 추론 상세**:
1. object의 추론된 타입 확인
2. `type: "object"` + schema에 properties 있음 → `properties[property]`에서 조회
3. 구조체 (currency, date, time 등) → `types.lookup(typeName)?.fields?.[property]`에서 조회
4. 미존재 → diagnostic

**테스트**: 리터럴/identifier/access/연산자 추론, `currency.amount` → TypeRegistry 경유, diagnostic.

---

### T17. Validator — 함수 타입 추론

**파일**: `src/validator/infer.ts`에 추가

**의존**: T16

**타입 변수 해소**:

```
1. typeBindings = {}
2. 인자를 왼쪽부터:
   a. 실제 추론 타입과 signature의 TypeExpression 대조
   b. type이 typeParameters에 포함 → typeBindings 기록
   c. typeParameters 있음 → 내부 재귀 대조
   d. lambda → 해소된 bindings로 params 타입 결정 → body infer → returns 호환 검증
3. signature.returns를 typeBindings로 치환 → 반환 타입
```

**테스트**: 비제네릭/단일 변수/복수 변수/lambda body 불일치.

---

### T18. Validator — optional 처리

**파일**: `src/validator/infer.ts`에 추가

**의존**: T16

**optional은 일급 타입 표현식**:
- `SchemaField.optional === true` → `{ type: "optional", typeParameters: [{ type: T }] }`
- `optional(T)`는 union의 특수 케이스가 아니라 **독립된 개념** (Rust `Option<T>`, Kotlin `T?`)

**규칙**:
- optional 타입에 직접 연산 → diagnostic (registry에 `"optional"` 타입 엔트리 없음 → 자연스럽게 실패)
- Coalesce: `optional(T)` → `T` (optional 해제, typeParameters[0] 추출)
- optional 객체의 필드 접근 → 결과도 optional 전파
- `optional(optional(T))` → `optional(T)` (멱등)

**테스트**: optional + 연산 → diagnostic, coalesce 후 연산 → 유효, 중첩 optional 평탄화.

---

### 🚧 검증 게이트 5

1. 유효 AST + 스키마 → 빈 Diagnostic
2. 타입 불일치/미등록 함수/optional 직접 연산 → diagnostic
3. filter 타입 추론 체인 동작
4. 복수 에러 한 번에 수집

---

## 다음 플랜: Evaluator (별도 스텝)

- Context (루트 객체, 스코프 체인, identifier 해석)
- Evaluator 코어 (literal, identifier, access, index)
- Evaluator 연산자 (registry 조회, 논리 단축 평가)
- Evaluator 함수 + lambda (스코프 바인딩)
- 값 유틸리티 (deepEqual — Equalable execute에서 사용)
- 공개 API + 통합 테스트

---

## 크리티컬 패스

```
T1 → T2 → T5 → T7 → T11 → T14 → T15 → T16 → T17 → T18
```

**10단계**

## 병렬 가능 그룹

- T6, T7, T8, T9 (네 레지스트리) — 서로 독립
- T10, T11, T12, T13 (내장 구현체) — 각 레지스트리에 독립
- T3, T5 — T1 완료 후 병렬
- T14 (Schema) — T2 이후 언제든

## Plan Summary

- **범위**: 정적 분석 스택 (값 타입 → AST → 레지스트리 → 스키마 → validator)
- **범위 밖**: evaluator, context, 값 유틸리티 → 다음 플랜
- **태스크 수**: 18개 태스크, 5개 phase
- **크리티컬 패스**: 10단계
- **검증 게이트**: 5개
- **핵심 패턴**: `{ type: "..." }` 일관 적용, 각 컨셉 고유 모양, 인터페이스 공유
- **열린 질문**:
  - Equalable의 operands 도출: 등록 시 selfType 기반 vs 명시적 지정
  - cross-type 논리 연산(boolean × null): OperatorDefinition 조합 수
