# Redstone

TypeScript 기반의 런타임 표현식 라이브러리. JSON-직렬화 가능한 AST와 evaluator를 제공하며, 다국어 포팅을 전제한다.

## Concepts

### 핵심

- [[ast]] — JSON-직렬화 가능한 표현식 트리. 프로젝트의 중심 계약
- [[validator]] — AST의 정합성을 검증하는 정적 분석기. schema 유무에 따라 구조 검증과 타입 검증을 수행
- [[evaluator]] — AST를 컨텍스트에 대해 평가하는 실행기. Result 모델로 에러 반환

### 데이터

- [[type-system]] — 값의 종류를 정의한다. 각 type은 존재와 구조(필드)를 선언한다. 스칼라, 구조체, 컨테이너로 분류
- [[context]] — 표현식이 평가되는 단일 객체 데이터 환경
- [[schema]] — 데이터의 형태를 type을 사용하여 기술하는 구조적 선언. type을 참조하되 정의하지 않는다. context schema는 schema의 구체적 적용

### 표현식

- [[operator]] — trait 기반 연산 기호 (산술, 비교, 논리). 신택스 슈거 포함
- [[function]] — 이름 기반 호출, 레지스트리 패턴으로 확장 가능
- [[trait]] — 타입과 연산자, 타입과 형변환을 연결하는 행위 계약

## 관계

```
                          ast
                           │
                   ┌───────┴───────┐
                   ▼               ▼
               validator       evaluator ◀──주입── context
              (diagnostic)    (Result)
                   │         ┌───┬─┴──────┐
              ┌────┤         ▼   │        ▼
              │    │     operator │     function
              │    │         │   │        │
              │    │      trait ◀─┘     registry ◀── 공유 의존성
              │    │         │            │
              │    │     type-system ◀──── validator (필드 접근 검증)
              │    │                       │
              │    └──────── 주입 ─────────┘
              │
              └──────── 검증 ──▶ operator

access/index: ast의 별도 노드 타입. operator(trait 기반)와 분리
              access — object(표현식) + property(문자열). uniform access: context 탐색과 type 필드 접근을 동일하게 처리
              index  — object(표현식) + index(표현식)

schema: context ──기술──▶ context schema ──주입──▶ validator
        schema는 type을 구성체로 사용한다 (schema → type 단방향 참조)
        type은 schema 없이도 존재한다
        trait: 반환 타입을 포함한다
        validator ──타입 추론──▶ trait (반환 타입 조회)
```

## Decisions

- [[0001-ast-centric-design]] — AST를 중심 계약으로, 텍스트 파서는 후속
- [[0002-native-date-currency-types]] — 날짜/통화를 네이티브 값 타입으로
- [[0003-operator-function-separation]] — 연산자와 함수를 분리
- [[0004-function-registry-pattern]] — 내장 함수를 레지스트리 패턴으로
- [[0005-single-object-context]] — 컨텍스트를 단일 객체로
- [[0006-trait-for-type-operator-relation]] — trait으로 타입-연산자 관계 정의
- [[0007-two-phase-error-handling]] — validation(diagnostic) + evaluation(Result) 2단계 에러 처리
- [[0008-no-timezone-free-date]] — 타임존 없는 순수 날짜를 도입하지 않는다
- [[0009-function-registry-as-shared-dependency]] — 함수 레지스트리를 독립적 공유 의존성으로
- [[0010-async-transparent-to-ast]] — AST는 비동기를 모른다, evaluator가 투명하게 처리
- [[0011-short-circuit-evaluation]] — 논리 연산자는 단축 평가한다
- [[0012-lambda-for-scope-binding]] — 스코프 바인딩을 위해 lambda 노드를 도입한다
- [[0013-build-over-existing-solutions]] — 기존 솔루션(JsonLogic, CEL, FEEL, GraalJS, GoRules) 대신 자체 구축한다
- [[0014-evaluator-trait-relationship]] — evaluator는 trait을 직접 참조한다 (calibrate 교정)
- [[0015-heterogeneous-currency-comparison-error]] — 이종 통화 비교는 모든 연산에서 에러다
- [[0016-truthiness-boolean-and-null-only]] — 논리 연산은 boolean과 null만 허용한다
- [[0017-name-resolution-failure-returns-null]] — 이름 해석 실패는 null을 반환한다
- [[0018-parameterized-trait-for-type-pairs]] — trait을 상대 타입으로 매개변수화한다
- [[0019-explicit-coercion-only]] — 형변환은 명시적 함수 호출로만 수행한다
- ~~[[0020-division-by-zero-returns-infinity]]~~ — 폐기, 0022로 대체
- [[0022-division-by-zero-is-error]] — 0으로 나누기는 에러다 (JSON 직렬화와 Infinity 충돌)
- [[0021-container-structural-equality]] — container는 구조적 동등 비교(deep equal)만 지원한다
- [[0023-bracket-operator-array-index-only]] — 인덱스 접근은 배열 전용이다 (0029에서 index 노드로 분리)
- [[0024-trait-based-type-conversion]] — 형변환은 trait 기반 구조적 계약, From만 우선, TryFrom 보류
- [[0025-context-schema-own-format]] — context 스키마는 Redstone 자체 형식, JSON 직렬화 가능, 커스텀 타입 확장에 열림
- [[0026-schema-type-registry-loose-coupling]] — 스키마와 타입 레지스트리는 약한 결합, 타입 정의는 나중에 등록 가능
- [[0027-trait-declares-return-type]] — trait 계약에 반환 타입을 포함한다. 풀 타입 추론의 근거
- [[0028-validator-schema-based-type-checking]] — validator는 schema 기반 타입 검증을 수행한다. optional=T|null, 미정의 타입 연산=에러
- [[0029-access-index-separate-node-types]] — 속성 접근(access)과 인덱스 접근(index)은 operator가 아닌 별도 노드 타입이다
- [[0030-literal-value-no-nested-value-key]] — 리터럴 value 내부 필드에 "value"를 사용하지 않는다 (date→date, time→time)
- [[0031-type-defines-structure-schema-references-type]] — type은 구조를 정의하고 schema는 type을 참조한다. type과 schema의 경계 확립
- [[0032-uniform-access-on-type-fields]] — access 노드는 type 내부 필드에 동작한다 (uniform access)
