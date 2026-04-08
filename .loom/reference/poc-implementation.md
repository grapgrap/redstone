# PoC 구현 레퍼런스

탐색적 구현(PoC)의 인터페이스, 시그니처, 컴포넌트 역할을 기록한다. 구현 삭제 후 리빌드의 참조 자료.

## 시스템 구성

```
src/
├── type-system/     # 값의 종류 선언, 타입 표현식
├── ast/             # JSON-직렬화 가능 표현식 트리
├── operator/        # 연산 기호. 타입 쌍 디스패치
├── function/        # 이름 기반 호출. 제네릭 시그니처
├── conversion/      # 타입 간 변환. (소스, 타겟) 쌍
├── schema/          # 데이터 환경의 형태 기술
├── context/         # 평가 시 데이터 바인딩
├── typechecker/     # AST 정적 분석 (Phase 1)
├── validator/       # context-schema 정합성 검증 (Phase 2)
├── evaluator/       # AST 평가 (Phase 3)
├── registries.ts    # 4개 레지스트리 파사드
├── builtins.ts      # 내장 항목 통합 등록
└── index.ts         # Public API
```

---

## 1. Type System

### Value (런타임 값)

```typescript
type ValueType =
  | "string"
  | "number"
  | "boolean"
  | "null"
  | "datetime"
  | "date"
  | "time"
  | "currency"
  | "array"
  | "object";

// Primitive — 값 자체가 자명
interface StringValue {
  type: "string";
  value: string;
}
interface NumberValue {
  type: "number";
  value: number;
}
interface BooleanValue {
  type: "boolean";
  value: boolean;
}
interface NullValue {
  type: "null";
}
interface DatetimeValue {
  type: "datetime";
  value: string;
} // ISO 8601 UTC

// 구조체 — 필드를 선언하는 복합 값
interface DateValue {
  type: "date";
  value: { date: string; timezone: string };
}
interface TimeValue {
  type: "time";
  value: { time: string; timezone: string };
}
interface CurrencyValue {
  type: "currency";
  value: { amount: number; code: string };
}

// 컨테이너 — 구조를 제공하는 타입
interface ArrayValue {
  type: "array";
  value: { items: readonly Value[] };
}
interface ObjectValue {
  type: "object";
  value: { properties: Readonly<Record<string, Value>> };
}

type Value =
  | StringValue
  | NumberValue
  | BooleanValue
  | NullValue
  | DatetimeValue
  | DateValue
  | TimeValue
  | CurrencyValue
  | ArrayValue
  | ObjectValue;
```

### TypeDefinition (타입 등록 정보)

```typescript
interface FieldDeclaration {
  readonly name: string;
  readonly type: string;
}

interface TypeDefinition {
  readonly name: string;
  readonly fields: readonly FieldDeclaration[];
}
```

### TypeExpression (타입 수준 표현식)

함수 시그니처에서 제네릭과 컨테이너 타입을 표현한다.

```typescript
interface ConcreteType {
  type: "concrete";
  name: string;
}
interface TypeVariable {
  type: "typeVar";
  name: string;
}
interface ArrayOfType {
  type: "arrayOf";
  element: TypeExpression;
}
interface OptionalType {
  type: "optional";
  inner: TypeExpression;
}
interface LambdaType {
  type: "lambda";
  parameters: readonly TypeExpression[];
  returnType: TypeExpression;
}

type TypeExpression =
  | ConcreteType
  | TypeVariable
  | ArrayOfType
  | OptionalType
  | LambdaType;
```

**헬퍼:**

```typescript
concrete(name: string): ConcreteType
typeVar(name: string): TypeVariable
arrayOf(element: TypeExpression): ArrayOfType
optional(inner: TypeExpression): OptionalType
lambda(parameters: readonly TypeExpression[], returnType: TypeExpression): LambdaType
```

### TypeRegistry

구조체 타입이 자신의 필드를 선언하는 장소.

```typescript
interface TypeRegistry {
  register(definition: TypeDefinition): void;
  lookup(typeName: string): TypeDefinition | undefined;
}

createTypeRegistry(): TypeRegistry
```

### 상수

```typescript
const NULL_VALUE: NullValue; // { type: "null" }
const TRUE_VALUE: BooleanValue; // { type: "boolean", value: true }
const FALSE_VALUE: BooleanValue; // { type: "boolean", value: false }
```

### 내장 타입 (10개)

| name                                    | fields                         |
| --------------------------------------- | ------------------------------ |
| string, number, boolean, null, datetime | 없음                           |
| date                                    | date(string), timezone(string) |
| time                                    | time(string), timezone(string) |
| currency                                | amount(number), code(string)   |
| array, object                           | 없음                           |

---

## 2. AST

JSON-직렬화 가능한 표현식 트리. 모든 노드는 `{ type }` 판별자를 가진다.

### 데이터 노드

```typescript
interface LiteralNode {
  type: "literal";
  valueType: string;
  value: unknown;
}
interface IdentifierNode {
  type: "identifier";
  name: string;
}
interface AccessNode {
  type: "access";
  object: Expression;
  property: string;
}
interface IndexNode {
  type: "index";
  object: Expression;
  index: Expression;
}
```

### 동작 노드

```typescript
interface OperatorNode {
  type: "operator";
  operator: string;
  operands: readonly Expression[];
}
interface FunctionNode {
  type: "function";
  name: string;
  parameters: readonly Expression[];
}
interface ConversionNode {
  type: "conversion";
  name: string;
  source: Expression;
}
```

### 보조 노드

```typescript
interface LambdaNode {
  type: "lambda";
  params: readonly string[];
  body: Expression;
}
```

### Expression (union)

```typescript
type Expression =
  | LiteralNode
  | IdentifierNode
  | AccessNode
  | IndexNode
  | OperatorNode
  | FunctionNode
  | ConversionNode
  | LambdaNode;
```

---

## 3. Operator

연산 기호. 피연산자의 타입 조합에 따라 동작이 달라진다.

### 인터페이스

```typescript
interface OperatorDeclaration {
  readonly operator: string;
  readonly operands: readonly string[];   // 타입명 배열
  readonly returnType: string;
}

interface OperatorImplementation {
  readonly execute: (operands: Value[]) => Value;
}

interface OperatorDefinition {
  readonly declaration: OperatorDeclaration;
  readonly implementation: OperatorImplementation;
}

interface OperatorRegistry {
  register(definition: OperatorDefinition): void;
  lookup(operator: string, operandTypes: string[]): OperatorDefinition | undefined;
  declarations(): OperatorDeclaration[];
}

createOperatorRegistry(): OperatorRegistry
```

### 내장 연산자

**산술** (number)

| 연산자              | operands         | returnType |
| ------------------- | ---------------- | ---------- |
| `+` `-` `*` `/` `%` | [number, number] | number     |

**문자열**

| 연산자 | operands         | returnType |
| ------ | ---------------- | ---------- |
| `+`    | [string, string] | string     |

**통화 산술**

| 연산자  | operands                                   | returnType | 제약        |
| ------- | ------------------------------------------ | ---------- | ----------- |
| `+` `-` | [currency, currency]                       | currency   | 동종 통화만 |
| `*`     | [currency, number] 또는 [number, currency] | currency   |             |
| `/`     | [currency, number]                         | currency   |             |
| `/`     | [currency, currency]                       | number     | 동종 통화만 |

**비교** (orderable: number, string, datetime, date, time, currency)

| 연산자            | operands | returnType |
| ----------------- | -------- | ---------- |
| `>` `>=` `<` `<=` | [T, T]   | boolean    |

**동등** (모든 타입)

| 연산자    | operands | returnType |
| --------- | -------- | ---------- |
| `==` `!=` | [T, T]   | boolean    |

컨테이너(array, object)의 동등 비교는 deep equal.

**논리**

| 연산자     | operands           | returnType |
| ---------- | ------------------ | ---------- |
| `and` `or` | [boolean, boolean] | boolean    |
| `not`      | [boolean]          | boolean    |

**Sugar**

| 연산자     | operands                         | returnType |
| ---------- | -------------------------------- | ---------- |
| `contains` | [string, string]                 | boolean    |
| `contains` | [array, string\|number\|boolean] | boolean    |

**보조 함수:**

```typescript
deepEqual(a: Value, b: Value): boolean
```

---

## 4. Function

이름 기반 호출. 제네릭 시그니처로 다형성을 표현한다.

### 인터페이스

```typescript
interface FunctionSignature {
  readonly typeParameters: readonly string[];        // ["T", "U"] 등
  readonly parameters: readonly TypeExpression[];    // 매개변수 타입
  readonly returnType: TypeExpression;               // 반환 타입
}

interface FunctionDeclaration {
  readonly name: string;
  readonly signature: FunctionSignature;
}

interface FunctionCallContext {
  readonly evaluate: (expr: Expression) => Value | Promise<Value>;
  readonly evaluateWithScope: (expr: Expression, scope: Record<string, Value>) => Value | Promise<Value>;
  readonly rawArgs: readonly Expression[];   // 미평가 AST 인자 (lambda 접근용)
}

interface FunctionImplementation {
  readonly execute: (args: Value[], context: FunctionCallContext) => Value | Promise<Value>;
}

interface FunctionDefinition {
  readonly declaration: FunctionDeclaration;
  readonly implementation: FunctionImplementation;
}

interface FunctionRegistry {
  register(definition: FunctionDefinition): void;
  lookup(name: string): FunctionDefinition | undefined;
  declarations(): FunctionDeclaration[];
}

createFunctionRegistry(): FunctionRegistry
```

### 내장 함수 (6개)

| 함수     | typeParameters | parameters                       | returnType |
| -------- | -------------- | -------------------------------- | ---------- |
| filter   | [T]            | arrayOf(T), lambda([T], boolean) | arrayOf(T) |
| map      | [T, U]         | arrayOf(T), lambda([T], U)       | arrayOf(U) |
| sum      | []             | arrayOf(number)                  | number     |
| any      | [T]            | arrayOf(T), lambda([T], boolean) | boolean    |
| every    | [T]            | arrayOf(T), lambda([T], boolean) | boolean    |
| coalesce | [T]            | optional(T), T                   | T          |

---

## 5. Conversion

타입 간 변환. (소스 타입, 타겟 타입) 쌍으로 동작이 달라진다.

### 인터페이스

```typescript
interface ConversionDeclaration {
  readonly name: string;
  readonly source: string;        // 소스 타입명
  readonly returnType: string;    // 타겟 타입명
}

interface ConversionImplementation {
  readonly execute: (source: Value) => Value;
}

interface ConversionDefinition {
  readonly declaration: ConversionDeclaration;
  readonly implementation: ConversionImplementation;
}

interface ConversionRegistry {
  register(definition: ConversionDefinition): void;
  lookupByName(name: string): ConversionDefinition | undefined;
  lookupByTypes(sourceType: string, targetType: string): ConversionDefinition | undefined;
  declarations(): ConversionDeclaration[];
}

createConversionRegistry(): ConversionRegistry
```

### 내장 형변환 (2개)

| name   | source   | returnType |
| ------ | -------- | ---------- |
| toDate | datetime | date       |
| toTime | datetime | time       |

---

## 6. Schema

타입이라는 어휘로 특정 데이터 환경의 형태를 기술하는 기술서.

```typescript
interface BaseSchemaField {
  readonly name: string;
  readonly optional?: boolean;
}

interface ScalarSchemaField extends BaseSchemaField {
  readonly kind: "scalar";
  readonly type: string; // 타입명 참조
}

interface EnumSchemaField extends BaseSchemaField {
  readonly kind: "enum";
  readonly values: readonly string[];
}

interface ArraySchemaField extends BaseSchemaField {
  readonly kind: "array";
  readonly elementType: SchemaField; // 재귀
}

interface ObjectSchemaField extends BaseSchemaField {
  readonly kind: "object";
  readonly fields: readonly SchemaField[]; // 재귀
}

type SchemaField =
  | ScalarSchemaField
  | EnumSchemaField
  | ArraySchemaField
  | ObjectSchemaField;

interface ContextSchema {
  readonly fields: readonly SchemaField[];
}
```

### 해석 함수

```typescript
// SchemaField → 타입명 변환
// scalar → field.type, enum → "string", array → "array", object → "object"
fieldToType(field: SchemaField): string

// 필드 배열에서 이름으로 검색
findField(fields: readonly SchemaField[], name: string): SchemaField | undefined
```

---

## 7. Context

표현식이 평가되는 단일 객체 데이터 환경.

```typescript
interface Context {
  readonly data: Readonly<Record<string, Value>>;
}

interface Scope {
  readonly bindings: Readonly<Record<string, Value>>;
  readonly parent: Scope | null;
}

// 팩토리
createContext(data: Record<string, Value>): Context
createScope(bindings: Record<string, Value>, parent?: Scope | null): Scope

// 이름 해석: scope chain → context.data 순서
resolveName(name: string, context: Context, scope: Scope | null): Value | undefined

// 프로퍼티 해석: object → properties, 구조체 → 필드, 그 외 → undefined
resolveProperty(value: Value, property: string): Value | undefined
```

---

## 8. Typechecker (Phase 1)

AST의 정합성을 검증하는 정적 분석기. 타입 전이를 추적한다.

### Public API

```typescript
typecheck(expression: Expression, schema: ContextSchema, registries: Registries): Diagnostic[]
```

### 모델

```typescript
type DiagnosticCategory = "error" | "warning";

interface Diagnostic {
  readonly category: DiagnosticCategory;
  readonly message: string;
  readonly node: Expression;
}
```

### 내부 구조

```typescript
// 검사 결과 — 추론된 타입 + 진단 목록
interface CheckResult {
  readonly type: string | null;
  readonly diagnostics: readonly Diagnostic[];
}

// 검사 문맥
interface CheckContext {
  readonly schema: ContextSchema;
  readonly registries: Registries;
}

// 람다 스코프 항목 — 타입명 + 스키마 구조 전파
interface ScopeEntry {
  readonly type: string;
  readonly schemaField?: SchemaField;
}

// 제네릭 바인딩 문맥 — 타입 변수 → 실제 타입 + 스키마 필드
interface BindingContext {
  readonly bindings: Map<string, string>;
  readonly schemaBindings: Map<string, SchemaField>;
  readonly typeVarNames: Set<string>;
}
```

### 노드 핸들러

```
checkNode → switch(expr.type):
  literal    → valueType 존재 확인. 추론 타입 = valueType
  identifier → lambdaScope → schema 순서로 탐색. 추론 타입 = fieldToType(field)
  access     → object 타입 추론 → schema 필드 or TypeRegistry 필드 탐색
  index      → object가 array인지 확인. 추론 타입 = schema elementType
  operator   → 논리(and/or/not) 특수 처리, 그 외 registry lookup. 추론 타입 = declaration.returnType
  function   → 2-pass: (1) 비람다 인자로 타입 변수 바인딩 (2) 람다 인자 검사
  conversion → registry lookup + source 타입 확인. 추론 타입 = declaration.returnType
  lambda     → top-level이면 에러 (함수 인자 위치에서만 유효)
```

### 제네릭 바인딩 메커니즘

```
resolveTypeExpression(typeExpr, bindings) → string | null
  concrete → name 그대로
  typeVar  → bindings에서 조회, 없으면 name 그대로
  arrayOf  → "array"
  optional → inner를 재귀 해석
  lambda   → null (타입이 아님)

bindTypeVariables(typeExpr, actualType, ctx, schemaField?) → void
  typeVar   → 미바인딩이면 actualType 저장. schemaField도 저장
  arrayOf   → actualType이 "array"이고 schemaField가 array이면,
              elementType으로 재귀하여 내부 타입 변수 바인딩
  optional  → inner로 재귀

findSchemaFieldByExpr(expr, context, lambdaScope) → SchemaField | undefined
  identifier → lambdaScope의 schemaField 또는 schema에서 탐색
  access     → parent의 SchemaField가 object이면 nested field 탐색
  index      → parent의 SchemaField가 array이면 elementType 반환
```

---

## 9. Validator (Phase 2)

context 데이터가 schema를 준수하는지 검증하는 데이터 검증기.

### Public API

```typescript
validate(context: Context, schema: ContextSchema): ValidationDiagnostic[]
```

### 모델

```typescript
type ValidationDiagnosticCategory = "error" | "warning";

interface ValidationDiagnostic {
  readonly category: ValidationDiagnosticCategory;
  readonly message: string;
  readonly path: string; // "fieldA.fieldB[0]" 형식
}
```

### 검증 로직

```
checkFields(fields, data, parentPath, diagnostics)
  → 각 필드에 대해:
    - 필수 필드 누락 검사
    - optional이면 누락 허용
    - 값이 있으면 checkField로 분기

checkField(field, value, path, diagnostics) → switch(field.kind):
  scalar → 타입명 일치 확인
  enum   → 값이 허용 목록에 포함되는지 확인
  object → 값이 object이면 fields를 재귀 검증
  array  → 값이 array이면 각 항목을 elementType으로 재귀 검증
```

---

## 10. Evaluator (Phase 3)

AST를 컨텍스트에 대해 평가하는 실행기. 유효한 입력을 전제한다.

### Public API

```typescript
evaluate(expression: Expression, context: Context, registries: Registries): Promise<Result>
```

### 모델

```typescript
interface Success<T = Value> { ok: true;  value: T }
interface Failure            { ok: false; error: EvaluationError }

interface EvaluationError {
  readonly category: string;
  readonly message: string;
  readonly node: Expression;
}

type Result<T = Value> = Success<T> | Failure;

success<T>(value: T): Success<T>
failure(category: string, message: string, node: Expression): Failure
```

### 노드 핸들러

```
evaluateNode → switch(expr.type):
  literal    → Value 직접 구성
  identifier → resolveName(scope → context). null이면 NULL_VALUE
  access     → object 평가 → resolveProperty
  index      → object 평가 → array items[index]
  operator   → and/or는 단축 평가, not은 단항, 그 외 registry lookup → execute
  function   → 인자 평가 → FunctionCallContext 구성 → implementation.execute
  conversion → source 평가 → implementation.execute
  lambda     → body를 직접 평가 (typechecker가 위치 보장)
```

### 단축 평가

- `and`: 좌항이 false면 우항 평가 안 함
- `or`: 좌항이 true면 우항 평가 안 함

### 런타임 에러

typechecker/validator를 전제하므로 방어적 코드 없음. 발생 가능한 에러:

- division by zero
- 이종 통화 연산
- 함수 실행 내부 에러 (EvaluationBridgeError로 전파)

---

## 11. Registries 파사드

```typescript
interface Registries {
  readonly types: TypeRegistry;
  readonly operators: OperatorRegistry;
  readonly functions: FunctionRegistry;
  readonly conversions: ConversionRegistry;
}

createRegistries(): Registries
```

## 12. 통합 등록

```typescript
registerBuiltins(registries: Registries): void
// → registerBuiltinTypes + registerBuiltinOperators + registerBuiltinFunctions + registerBuiltinConversions
```

---

## 3단계 처리 흐름

```
typecheck(expression, schema, registries) → Diagnostic[]      // 정적 분석
validate(context, schema)                 → ValidationDiagnostic[]  // 데이터 검증
evaluate(expression, context, registries) → Result             // 평가
```

세 단계는 실행상 독립적. evaluator는 typecheck와 validate의 통과를 계약으로 전제한다.

---

## 공통 패턴

### Declaration / Implementation 분리

모든 동작(operator, function, conversion)은 동일 패턴:

- **Declaration** — JSON-직렬화 가능. 이름, 입력, returnType. 포팅 계약
- **Implementation** — 런타임 실행 로직. 플랫폼별 제공
- **Definition** — Declaration + Implementation 결합
- **Registry** — Definition을 저장/조회. 소비자가 lookup

### 모듈 구조

각 모듈은 `model.ts`(타입), `registry.ts`(레지스트리), `builtins.ts`(내장 항목), `index.ts`(exports)로 구성.
