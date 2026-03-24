# 기초 엔진 구현

## 핵심 구조

```
                    TraitRegistry (공유 의존성)
                   ┌─────────────────────────┐
                   │ (operator, lhs, rhs)     │
                   │   → returnType           │◀── validator (타입 추론)
                   │   → implementation       │◀── evaluator (실행)
                   ├─────────────────────────┤
                   │ (source, target)         │
                   │   → conversion impl      │◀── 형변환 함수
                   └─────────────────────────┘

    FunctionRegistry (공유 의존성)
   ┌────────────────────────────┐
   │ name → signature + impl   │◀── validator (시그니처 기반 타입 추론)
   │                            │◀── evaluator (함수 실행)
   └────────────────────────────┘
```

데이터 흐름:

1. AST(JSON) → validator(schema, trait registry, function registry) → diagnostics
2. AST(JSON) → evaluator(context, trait registry, function registry) → Result<Value>

validator와 evaluator는 독립적이다. 같은 레지스트리를 주입받되, 서로를 모른다.

## 파일 구조

```
src/
  types.ts              — 값 타입 정의 (Value, ValueType)
  ast.ts                — AST 노드 타입 정의 (Expression)
  result.ts             — Result, Diagnostic 에러 모델
  trait-registry.ts     — TraitRegistry (연산자 trait + 형변환 trait)
  function-registry.ts  — FunctionRegistry (시그니처 + 구현)
  schema.ts             — ContextSchema 정의
  evaluator.ts          — evaluate() 구현
  validator.ts          — validate() 구현
  builtins/
    traits.ts           — 내장 타입의 trait 등록
    functions.ts        — 내장 함수 등록
  index.ts              — 공개 API
```

## 작업 목록

### 1. 프로젝트 셋업

#### 작업 견적

- 환경 구성: 낮음 — TypeScript, 빌드, 테스트 프레임워크 선택과 초기화

#### 작업 순서

- 의존: 없음

#### 세부 작업 목록

- [ ] package.json — 프로젝트 메타데이터, npm 패키지 설정
- [ ] tsconfig.json — TypeScript 설정
- [ ] 테스트 프레임워크 설정 (vitest)
- [ ] 빌드 설정 (tsup 또는 tsc)

### 2. 값 타입 정의

#### 작업 견적

- 타입 모델링: 보통 — 10종 값 타입의 discriminated union, 구조체 필드 정의

#### 작업 순서

- 의존: 1
- 병렬: 없음 (다른 모든 태스크의 기반)

#### 세부 작업 목록

- [ ] src/types.ts — Value discriminated union (string, number, boolean, null, datetime, date, time, currency, array, object)
- [ ] src/types.ts — ValueType 타입, 타입 가드, 구조체 필드 정의
- [ ] 테스트 — 값 생성, 타입 식별

### 3. AST 노드 + 에러 모델

#### 작업 견적

- AST 노드: 보통 — 9종 노드의 discriminated union, JSON 직렬화
- 에러 모델: 낮음 — Result와 Diagnostic 타입 정의

#### 작업 순서

- 의존: 2
- 병렬: 없음

#### 세부 작업 목록

- [ ] src/ast.ts — Expression discriminated union (literal, identifier, access, index, operator, function, lambda, array, object)
- [ ] src/result.ts — Result<T> (ok/failure), EvaluationError (category + node + message)
- [ ] src/result.ts — Diagnostic (category + node + message), diagnostic 수집 유틸리티
- [ ] 테스트 — AST 노드 생성, JSON 직렬화/역직렬화

### 4. Trait 시스템 + 내장 trait

#### 작업 견적

- 레지스트리 설계: 보통 — (operator, lhs, rhs) → entry 매핑, 조회 API
- 내장 trait 등록: 높음 — 10종 타입 × 연산자 조합, 형변환 조합. 각 구현의 엣지 케이스 (0으로 나누기, 이종 통화 등)

#### 작업 순서

- 의존: 2
- 병렬: 3과 병렬 가능

#### 세부 작업 목록

- [ ] src/trait-registry.ts — TraitRegistry 클래스 (registerOperator, lookupOperator, resolveReturnType, registerConversion, lookupConversion)
- [ ] src/builtins/traits.ts — Arithmetic<number,number>, Comparable<number,number>, Equatable 등
- [ ] src/builtins/traits.ts — currency 산술/비교 (동종 통화 검증)
- [ ] src/builtins/traits.ts — Logical (boolean, null의 truthiness)
- [ ] src/builtins/traits.ts — From (형변환) 등록
- [ ] 테스트 — trait 조회, 내장 연산 실행, 미정의 조합 에러

### 5. 함수 레지스트리 + 시그니처

#### 작업 견적

- 레지스트리: 보통 — 이름 → (구현 + 시그니처) 매핑
- 시그니처 타입 표현식: 보통 — 3종 재귀 타입 표현식 (타입 참조, 매개변수화, 람다)

#### 작업 순서

- 의존: 2
- 병렬: 3, 4와 병렬 가능

#### 세부 작업 목록

- [ ] src/function-registry.ts — FunctionRegistry 클래스 (register, lookup)
- [ ] src/function-registry.ts — FunctionSignature (typeParameters, parameters, returns)
- [ ] src/function-registry.ts — TypeExpression (reference, parameterized, lambda) discriminated union
- [ ] 테스트 — 함수 등록, 조회, 시그니처 표현

### 6. Schema

#### 작업 견적

- 스키마 모델: 보통 — 필드, optional, 배열 요소 타입, enum, 중첩 구조

#### 작업 순서

- 의존: 2
- 병렬: 3, 4, 5와 병렬 가능

#### 세부 작업 목록

- [ ] src/schema.ts — ContextSchema, SchemaField (type reference, optional, array element type, enum, nested)
- [ ] 테스트 — 스키마 생성, 필드 타입 조회

### 7. Evaluator

#### 작업 견적

- AST 순회: 보통 — 노드 타입별 분기
- 스코프 관리: 보통 — context + lambda 스코프 체인
- 연산 실행: 보통 — trait 조회 위임
- 논리 연산: 보통 — 단축 평가, boolean/null 제한
- 엣지 케이스: 보통 — null 전파, 이름 해석 실패

#### 작업 순서

- 의존: 3, 4, 5
- 병렬: 6과 병렬 가능

#### 세부 작업 목록

- [ ] src/evaluator.ts — evaluate() 메인 함수, 노드 타입별 핸들러
- [ ] src/evaluator.ts — Context 구현 (루트 객체, 스코프 체인, identifier 해석)
- [ ] src/evaluator.ts — literal, identifier, access, index 평가
- [ ] src/evaluator.ts — operator 평가 (trait 조회, 단축 평가)
- [ ] src/evaluator.ts — function 평가 (레지스트리 조회, lambda 스코프 바인딩)
- [ ] 테스트 — examples/ 기반 평가 검증

### 8. 내장 함수

#### 작업 견적

- 컬렉션 함수: 보통 — filter, map, sum, any/every + lambda 실행
- 유틸리티: 낮음 — coalesce, 형변환 래퍼 (toNumber, toString 등)

#### 작업 순서

- 의존: 7
- 병렬: 없음

#### 세부 작업 목록

- [ ] src/builtins/functions.ts — filter, map (lambda 인자 처리)
- [ ] src/builtins/functions.ts — sum, any, every (집계)
- [ ] src/builtins/functions.ts — coalesce (null 처리)
- [ ] src/builtins/functions.ts — toNumber, toString 등 (From trait 위임)
- [ ] 테스트 — 각 함수 동작 검증

### 9. Validator — 구조 검증

#### 작업 견적

- AST 순회: 보통 — 노드 타입별 구조 규칙
- diagnostic 수집: 낮음 — 에러 누적 패턴

#### 작업 순서

- 의존: 3, 5
- 병렬: 7과 병렬 가능

#### 세부 작업 목록

- [ ] src/validator.ts — validate() 메인 함수, 구조 검증 패스
- [ ] src/validator.ts — 노드 구조 검증 (필수 필드, 노드 타입)
- [ ] src/validator.ts — 연산자 검증 (피연산자 수, 알 수 없는 연산자)
- [ ] src/validator.ts — 함수 검증 (레지스트리 존재, 인자 수)
- [ ] src/validator.ts — access/index/lambda 검증
- [ ] 테스트 — 유효/무효 AST에 대한 diagnostic 검증

### 10. Validator — 타입 검증

#### 작업 견적

- 타입 추론 엔진: 높음 — 리프→루트 타입 전파, trait 반환 타입, 함수 시그니처 타입 변수 해소
- optional 처리: 보통 — T|null 추론, coalesce 반환 타입

#### 작업 순서

- 의존: 4, 5, 6, 9

#### 세부 작업 목록

- [ ] src/validator.ts — 타입 추론 패스 (inferType)
- [ ] src/validator.ts — 리프 추론 (리터럴, identifier→schema)
- [ ] src/validator.ts — access/index 타입 추론 (schema 탐색, type 필드)
- [ ] src/validator.ts — 연산자 반환 타입 추론 (trait 조회)
- [ ] src/validator.ts — 함수 타입 추론 (시그니처 기반 타입 변수 해소, lambda params 타입)
- [ ] src/validator.ts — optional 필드 처리 (T|null)
- [ ] 테스트 — 타입 추론 정확성, 타입 에러 검출

### 11. 공개 API + 통합 테스트

#### 작업 견적

- API: 낮음 — evaluate(), validate() 진입점
- 통합 테스트: 보통 — examples/ 10개 시나리오 E2E

#### 작업 순서

- 의존: 7, 9 (최소), 8, 10 (완전)

#### 세부 작업 목록

- [ ] src/index.ts — evaluate(), validate() 공개 API, 레지스트리 구성
- [ ] 테스트 — examples/ 기반 통합 테스트 (리터럴부터 극단 시나리오까지)

## 검증

- examples/01~10의 모든 AST가 evaluator에서 기대 결과로 평가되는가
- examples/의 schema가 있는 케이스에서 validator가 올바른 타입을 추론하는가
- 잘못된 AST에 대해 validator가 모든 diagnostic을 한 번에 수집하는가
- trait이 정의되지 않은 타입 조합에서 evaluator는 Result.failure, validator는 diagnostic을 반환하는가
- JSON 직렬화/역직렬화 왕복이 정확한가
