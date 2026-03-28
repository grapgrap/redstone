# Redstone

호스트 애플리케이션이 비즈니스 규칙을 표현하고 실행하는 표현식 엔진. JSON-직렬화 가능한 AST로 표현식을 교환하며, 다국어 포팅을 전제한다. TypeScript 레퍼런스 구현을 제공한다.

포팅 계약 — 타입 매핑, 함수 시그니처, 형변환 매핑 — 은 Declaration으로 분리되어 JSON-직렬화 가능하다. 각 플랫폼은 동일한 Declaration에 대해 자신의 Implementation을 제공한다.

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
- [[trait]] — 타입과 연산자를 연결하는 행위 계약. 설계 패턴으로 존재하며 OperatorDefinition에 녹아 있다
- [[conversion]] — 타입 간 변환의 구조적 계약. trait과 동일한 패턴이나 별도 레지스트리로 관리

## 관계

```
                          ast
                           │
                   ┌───────┴───────┐
                   ▼               ▼
               validator       evaluator ◀──주입── context
              (diagnostic)    (Result)
                   │         ┌───┬─┴──────────┐
              ┌────┤         ▼   │        ▼   ▼
              │    │     operator │   function conversion
              │    │         │   │        │       │
              │    │      trait ◀─┘        │       │
              │    │         │             │       │
              │    │     type-system       │       │
              │    │         ▲             │       │
              │    │         └─────────────┘       │
              │    │                               │
              │    └──────── 주입 ─── validator ◀───┘
              │
              └──────── 검증 ──▶ operator

access/index: ast의 별도 노드 타입. operator(trait 기반)와 분리
              access — object(표현식) + property(문자열). uniform access: context 탐색과 type 필드 접근을 동일하게 처리
              index  — object(표현식) + index(표현식)

conversion: trait과 동일한 구조적 계약 패턴. 별도 레지스트리(ConversionRegistry)로 관리
            evaluator와 validator가 형변환 레지스트리를 직접 주입받아 명시적 형변환을 조회

schema: context ──기술──▶ context schema ──주입──▶ validator
        schema는 type을 구성체로 사용한다 (schema → type 단방향 참조)
        type은 schema 없이도 존재한다
        trait: 반환 타입을 포함한다
        validator ──타입 추론──▶ trait (연산자 반환 타입 조회)
                               ▶ function 시그니처 (함수 반환 타입 + 타입 변수 해소)
                               ▶ conversion (명시적 형변환 타입 추론)
        function 시그니처: typeParameters + parameters + returns. 타입 표현식 3종(타입 참조, 매개변수화, 람다)
```
