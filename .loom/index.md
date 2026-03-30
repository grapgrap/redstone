# Redstone

호스트 애플리케이션이 비즈니스 규칙을 표현하고 실행하는 표현식 엔진. JSON-직렬화 가능한 AST로 표현식을 교환하며, 다국어 포팅을 전제한다. TypeScript 레퍼런스 구현을 제공한다.

포팅 계약 — 타입 매핑, 함수 시그니처, 형변환 매핑 — 은 Declaration으로 분리되어 JSON-직렬화 가능하다. 각 플랫폼은 동일한 Declaration에 대해 자신의 Implementation을 제공한다.

## 구성요소 분류

- **재료**: 시스템을 이루는 구성 요소
- **조직**: 재료를 조직하여 쿼리 편의와 포팅 커버리지 가시성을 제공
- **입력**: 시스템이 처리를 보장해야 하는 요소
- **소비자**: 레지스트리를 소비하여 입력을 처리

## Concepts

### 재료 — 타입

- [[type-system]] — 값의 종류에 대한 존재를 선언한다. primitive(자명), 구조체(필드 선언 필요), 컨테이너(구조 제공)로 분류

### 재료 — 동작

- [[operator]] — 연산 기호. 피연산자의 타입 조합에 따라 동작이 달라진다 (타입 쌍 디스패치)
- [[function]] — 이름 기반 호출. 시그니처의 타입 변수 해소로 다형성을 달성한다
- [[conversion]] — 타입 간 변환. (소스 타입, 타겟 타입) 쌍으로 동작이 달라진다

각 동작은 통일 프레임(이름, 입력, returnType, 다형성 표현)을 공유하되, 입력 프로퍼티와 다형성 방식은 역할에 맞게 다르다.

### 조직

- [[registry]] — 재료(타입, 동작)를 조직하여 소비자가 조회할 수 있게 하고, 포팅 시 커버리지를 가시화한다. Declaration과 Implementation을 함께 보관

### 입력

- [[ast]] — JSON-직렬화 가능한 표현식 트리. 동작의 조합을 표현한다
- [[schema]] — 타입이라는 어휘로 특정 데이터 환경의 형태를 기술하는 기술서. 타입은 존재를 선언하고, 스키마는 형태를 기술한다
- [[context]] — 표현식이 평가되는 단일 객체 데이터 환경

### 소비자

- [[typechecker]] — AST의 정합성을 검증하는 정적 분석기. 타입 전이를 추적한다
- [[validator]] — context 데이터가 schema를 준수하는지 검증하는 데이터 검증기
- [[evaluator]] — AST를 컨텍스트에 대해 평가하는 실행기. 유효한 입력을 전제하고 값을 연산한다

세 소비자는 실행상 독립적이다. 같은 입력(AST, schema, registries, context)을 각자의 관점에서 소비하지만, 서로의 실행에 의존하지 않는다. evaluator는 typecheck와 validate의 통과를 계약으로 전제한다.

## 관계

```
                          ast
                           │
                   ┌───────┴───────┐
                   ▼               ▼
              typechecker      evaluator ◀──주입── context
              (diagnostic)    (Result)                │
                   │         ┌───┬─┴──────────┐      │
              ┌────┤         ▼   │        ▼   ▼      │
              │    │     operator │   function conversion
              │    │         │   │        │       │
              │    │         │   │        │       │
              │    │     type-system       │       │
              │    │         ▲             │       │
              │    │         └─────────────┘       │
              │    │                               │
              │    └──────── 주입 ─── typechecker ◀─┘
              │
              └──────── 검증 ──▶ operator

validator ◀── context + schema ──▶ (diagnostic)

access/index: ast의 별도 노드 타입. operator와 분리
              access — object(표현식) + property(문자열). uniform access: context 탐색과 type 필드 접근을 동일하게 처리
              index  — object(표현식) + index(표현식)

conversion: (소스 타입, 타겟 타입) 쌍으로 관리. 별도 레지스트리(ConversionRegistry)
            evaluator와 typechecker가 형변환 레지스트리를 직접 주입받아 명시적 형변환을 조회

schema: context ──기술──▶ context schema ──주입──▶ typechecker
        schema는 type을 구성체로 사용한다 (schema → type 단방향 참조)
        type은 schema 없이도 존재한다
        typechecker ──타입 추론──▶ 연산자 (returnType 조회)
                                  ▶ function 시그니처 (타입 변수 해소)
                                  ▶ conversion (returnType 추론)
        function 시그니처: typeParameters + parameters + returnType. 타입 표현식 3종(타입 참조, 매개변수화, 람다)

3단계 처리:
        typecheck(expression, schema, registries) → Diagnostic[]
        validate(context, schema)                 → Diagnostic[]
        evaluate(expression, context, registries) → Result
```
