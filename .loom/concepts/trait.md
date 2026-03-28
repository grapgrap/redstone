# Trait

타입이 구현할 수 있는 행위의 계약. 타입과 연산자를 연결하는 설계 패턴이다.

## 목적

타입과 연산자가 독립적으로 확장 가능하도록 관계를 분리한다.

### 핵심 시나리오

- 새로운 타입이 추가되면, 기존 trait을 구현하여 어떤 연산자를 지원하는지 선언한다
- 새로운 연산자가 추가되면, 새 trait을 정의하고 기존 타입들이 이를 구현한다
- 이항 연산자의 유효한 타입 조합을 trait 구현으로 정의한다

## 동작 원리

### 역할

Rust의 trait을 차용한 설계 패턴이다. 코드에서 독립 entity(Trait 인터페이스)로 존재하지 않고, OperatorDefinition에 녹아 있다.

OperatorDefinition은 Declaration(포팅 계약)과 Implementation(플랫폼 구현)으로 구성된다:

**Declaration** (JSON-직렬화 가능한 포팅 계약):
- trait 이름: `name` (e.g., "equalable", "comparable", "arithmetic", "logical")
- trait이 묶는 연산자: `operators`
- 매개변수화(Rhs): `operands`. 비어 있으면 [Self, Self] (동일 타입)
- 반환 타입: `returnType`

**Implementation** (플랫폼별 구현):
- `execute`: 연산자와 피연산자를 받아 결과를 산출

trait 구현 등록: `operators.register(selfType, definitions[])` — 타입이 trait 구현 배열을 등록

### 핵심 동작

- 연산자 trait은 하나 이상의 연산자를 묶는다
- 타입은 하나 이상의 trait을 구현한다. 동일 trait을 다른 Rhs로 복수 구현할 수 있다 (e.g., currency는 [currency, currency]와 [currency, number] 쌍 모두 arithmetic을 구현)
- evaluator는 연산자를 평가할 때, (좌항 타입, 우항 타입) 쌍에 대한 trait 구현을 조회한다
- 정의되지 않은 타입 조합에 연산자를 적용하면 에러이다

## 트레이드오프

- trait은 타입과 연산자의 관계를 정의한다. 함수의 파라미터 타입 제약은 함수 선언에서 직접 명시한다
- 형변환도 trait과 동일한 구조적 계약 패턴을 따르나, 별도 concept([[conversion]])과 별도 레지스트리로 분리된다

## 관련 컨셉

- [[type-system]] - 타입이 trait을 구현한다
- [[operator]] - trait이 연산자 집합을 정의한다
- [[conversion]] - trait과 동일한 구조적 계약 패턴을 형변환에 적용한다
- [[evaluator]] - (좌항, 우항) 타입 쌍으로 trait 구현을 조회하고 연산을 수행한다
- [[validator]] - trait의 반환 타입 정보를 사용하여 표현식의 타입을 추론한다
