# 컨셉 기반 클린 리빌드

## 핵심 구조

탐색적 구현을 통해 검증된 컨셉 문서를 토대로, 코드를 완전히 삭제하고 처음부터 재작성한다.

시스템 층위 (의존 순서):
1. **재료**: 타입 → 동작(연산자/함수/형변환)
2. **조직**: 레지스트리
3. **입력**: AST, 스키마, 컨텍스트
4. **소비자**: validator, evaluator (독립적, 병렬 가능)

핵심 설계 결정 (이번 세션):
- trait 제거 — 각 동작이 자체 다형성 정의 (0044)
- 동작 선언 통일 프레임: 이름/입력/returnType/다형성 표현 (0045)
- 타입은 존재 선언, 스키마는 형태 기술 (0047)
- validator/evaluator 실행 독립성 (0048)
- 레지스트리가 시스템 어휘

## 파일 구조

```
src/
├── type-system/          # Phase 1
│   ├── model.ts          # Value, ValueType, TypeDefinition
│   ├── type-expression.ts # TypeExpression, 헬퍼
│   ├── constants.ts      # NULL_VALUE, TRUE_VALUE, FALSE_VALUE
│   ├── registry.ts       # createTypeRegistry
│   ├── builtins.ts       # registerBuiltinTypes
│   └── index.ts
│
├── ast/                  # Phase 1
│   ├── model.ts          # 데이터/동작/보조 노드 타입
│   ├── guards.ts         # isScalarLiteral 등
│   └── index.ts
│
├── operator/             # Phase 2
│   ├── model.ts          # OperatorDeclaration (operator/operands/returnType)
│   ├── registry.ts       # createOperatorRegistry
│   ├── builtins.ts       # 내장 연산자 등록
│   └── index.ts
│
├── function/             # Phase 2
│   ├── model.ts          # FunctionDeclaration (name/parameters/returnType + signature)
│   ├── registry.ts       # createFunctionRegistry
│   ├── builtins.ts       # 내장 함수 등록
│   └── index.ts
│
├── conversion/           # Phase 2
│   ├── model.ts          # ConversionDeclaration (name/source/returnType)
│   ├── registry.ts       # createConversionRegistry
│   ├── builtins.ts       # 내장 형변환 등록
│   └── index.ts
│
├── schema/               # Phase 3
│   ├── model.ts          # ContextSchema, SchemaField
│   ├── resolve.ts        # fieldToType, findField
│   └── index.ts
│
├── context/              # Phase 3
│   ├── model.ts          # Context 인터페이스
│   ├── context.ts        # createContext, 스코프 관리
│   └── index.ts
│
├── validator/            # Phase 4
│   ├── model.ts          # Diagnostic
│   ├── validator.ts      # 구조 검증
│   ├── infer.ts          # 타입 추론
│   └── index.ts
│
├── evaluator/            # Phase 5
│   ├── model.ts          # Result, Success, Failure
│   ├── evaluator.ts      # 노드 평가
│   └── index.ts
│
├── registries.ts         # Phase 6 — Registries 파사드
├── builtins.ts           # Phase 6 — 전체 빌트인 등록
└── index.ts              # Phase 6 — Public API
```

## 작업 목록

### 0. 기존 구현 전체 삭제

#### 작업 견적

- 삭제: 낮음 — src/ 하위 .ts 파일 전수 삭제

#### 작업 순서

- 의존: 없음
- 병렬: 없음

#### 세부 작업 목록

- [ ] src/ 하위 모든 .ts 파일 삭제 (50개)
- [ ] 빈 src/ 디렉토리 구조 유지

### 1. 기반 — 타입 시스템 + AST 모델

#### 작업 견적

- 타입 모델: 보통 — Value/ValueType/TypeDefinition + 스칼라/구조체/컨테이너 세 분류
- TypeExpression: 보통 — 타입 참조/매개변수화/람다의 재귀 구조
- AST 모델: 보통 — 데이터/동작/보조 노드 분류, 통일 프레임 반영 (source, parameters)
- TypeRegistry: 낮음 — register/lookup/isLiteral/structuredTypes

#### 작업 순서

- 의존: Phase 0
- 병렬: 없음

#### 세부 작업 목록

- [ ] src/type-system/model.ts — Value, ValueType, ScalarValue, StructuredValue, ContainerValue, TypeDefinition, TypeRegistry 인터페이스
- [ ] src/type-system/type-expression.ts — TypeExpression 인터페이스, typeVar, arrayOf, optional, lambda 헬퍼
- [ ] src/type-system/constants.ts — NULL_VALUE, TRUE_VALUE, FALSE_VALUE
- [ ] src/type-system/registry.ts — createTypeRegistry 구현
- [ ] src/type-system/builtins.ts — 10개 내장 타입 등록 (string, number, boolean, null, datetime, date, time, currency, array, object)
- [ ] src/type-system/index.ts — public exports
- [ ] src/ast/model.ts — 데이터 노드(literal, identifier, access, index), 동작 노드(operator: operands, function: parameters, conversion: source), 보조 노드(lambda), Expression union
- [ ] src/ast/guards.ts — isScalarLiteral (TypeRegistry 기반)
- [ ] src/ast/index.ts — public exports

### 2. 동작 선언 + 레지스트리

#### 작업 견적

- 연산자 모델/레지스트리: 보통 — (연산자, 타입 조합) 디스패치, 부분 매칭
- 함수 모델/레지스트리: 낮음 — 이름 기반 단일 조회
- 형변환 모델/레지스트리: 낮음 — (소스, 타겟) 쌍 + 이름 조회
- 빌트인 연산자: 높음 — 산술/비교/논리/동등/교차타입/sugar 다수
- 빌트인 함수: 보통 — filter/map/sum/any/every/coalesce + lambda 처리
- 빌트인 형변환: 낮음 — DatetimeToDate, DatetimeToTime 2개

#### 작업 순서

- 의존: Phase 1
- 병렬: operator/function/conversion 모델+레지스트리는 병렬 가능. 빌트인은 모델 완성 후

#### 세부 작업 목록

- [ ] src/operator/model.ts — OperatorDeclaration (operator/operands/returnType), OperatorDefinition (Declaration + Implementation), OperatorRegistry 인터페이스
- [ ] src/operator/registry.ts — createOperatorRegistry (타입 쌍 디스패치, 부분 매칭)
- [ ] src/operator/builtins.ts — 산술, 비교, 논리, 동등, 교차타입(currency*number 등), contains
- [ ] src/operator/index.ts
- [ ] src/function/model.ts — FunctionDeclaration (name/signature with returnType), FunctionDefinition, FunctionRegistry 인터페이스
- [ ] src/function/registry.ts — createFunctionRegistry
- [ ] src/function/builtins.ts — filter, map, sum, any, every, coalesce
- [ ] src/function/index.ts
- [ ] src/conversion/model.ts — ConversionDeclaration (name/source/returnType), ConversionDefinition, ConversionRegistry 인터페이스
- [ ] src/conversion/registry.ts — createConversionRegistry
- [ ] src/conversion/builtins.ts — DatetimeToDate, DatetimeToTime
- [ ] src/conversion/index.ts

### 3. 입력 — 스키마 + 컨텍스트

#### 작업 견적

- 스키마 모델: 낮음 — ContextSchema, SchemaField 변형들
- 스키마 해석: 보통 — fieldToType, findField (access/index 체인 탐색)
- 컨텍스트: 보통 — raw 데이터 → 타입 값 변환, 스코프 체인

#### 작업 순서

- 의존: Phase 1 (타입 시스템)
- 병렬: Phase 2와 병렬 가능

#### 세부 작업 목록

- [ ] src/schema/model.ts — ContextSchema, ScalarSchemaField, EnumSchemaField, ArraySchemaField, ObjectSchemaField
- [ ] src/schema/resolve.ts — fieldToType, findField
- [ ] src/schema/index.ts
- [ ] src/context/model.ts — Context 인터페이스
- [ ] src/context/context.ts — createContext, 스코프 생성/탐색
- [ ] src/context/index.ts

### 4. 소비자 — Validator

#### 작업 견적

- 구조 검증: 보통 — 노드별 필수 필드, 레지스트리 존재 확인
- 타입 추론: 높음 — 리프→access→연산자→함수(타입 변수 해소)→형변환 전파, optional 처리

#### 작업 순서

- 의존: Phase 1, 2, 3
- 병렬: Phase 5 (Evaluator)와 병렬 가능

#### 세부 작업 목록

- [ ] src/validator/model.ts — Diagnostic (category, message, node)
- [ ] src/validator/validator.ts — validate 함수, 구조 검증
- [ ] src/validator/infer.ts — infer 함수, 타입 추론 + 타입 변수 해소
- [ ] src/validator/index.ts

### 5. 소비자 — Evaluator

#### 작업 견적

- Result 모델: 낮음 — Success/Failure/Result + 헬퍼
- 노드 평가: 보통 — 노드별 핸들러, 단축 평가, 스코프 바인딩, 에러 전파

#### 작업 순서

- 의존: Phase 1, 2, 3
- 병렬: Phase 4 (Validator)와 병렬 가능

#### 세부 작업 목록

- [ ] src/evaluator/model.ts — Result<T>, Success, Failure, EvaluationError, success/failure 헬퍼
- [ ] src/evaluator/evaluator.ts — evaluate 함수, 노드별 핸들러
- [ ] src/evaluator/index.ts

### 6. 통합 — Public API + 테스트

#### 작업 견적

- Registries 파사드: 낮음 — 4개 레지스트리 집합
- 빌트인 등록: 낮음 — 기계적 조합
- Public API: 낮음 — export 정리
- 통합 테스트: 보통 — evaluator + validator 시나리오

#### 작업 순서

- 의존: Phase 4, 5

#### 세부 작업 목록

- [ ] src/registries.ts — Registries 인터페이스, createRegistries
- [ ] src/builtins.ts — registerBuiltins (전체 빌트인 일괄 등록)
- [ ] src/index.ts — Public API exports
- [ ] src/__tests__/integration-evaluator.test.ts — 리터럴, 참조, 연산자, 함수, 형변환 시나리오
- [ ] src/__tests__/integration-validator.test.ts — 구조 검증, 타입 추론, diagnostic 수집 시나리오

## 검증

- 각 Phase 완료 시: TypeScript 컴파일 통과
- Phase 2 완료 시: 레지스트리 단위 테스트 통과
- Phase 4 완료 시: validator 단위 테스트 통과
- Phase 5 완료 시: evaluator 단위 테스트 통과
- Phase 6 완료 시: 전체 통합 테스트 통과, yarn build 성공
