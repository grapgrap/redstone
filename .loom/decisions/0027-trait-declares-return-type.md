# Trait이 반환 타입을 선언한다

## 맥락

trait은 (좌항 타입, 우항 타입) 쌍으로 "어떤 연산이 가능한가"를 정의하고 있었다. 그러나 "그 연산의 결과가 어떤 타입인가"는 정의하지 않았다. validator가 schema 기반으로 표현식의 타입을 추론하려면, 연산 결과의 타입을 알아야 한다.

## 결정

trait 계약에 반환 타입을 포함한다. 연산자 trait은 (좌항 타입, 우항 타입) → 반환 타입을 선언하고, 형변환 trait은 (소스 타입, 타겟 타입) → 타겟 타입을 선언한다.

- 연산자 trait: `Arithmetic<number, number> → number`, `Comparable<number, number> → boolean`
- 형변환 trait: `From<string, number> → number` (타겟 타입과 동일)

이로써 타입 정보가 리프(schema가 제공)에서 루트까지 자연스럽게 전파된다. 풀 타입 추론은 별도 결정이 아니라 반환 타입 선언의 귀결이다.

### 제약 조건

- validator가 schema 기반 타입 추론을 수행하려면 모든 연산의 결과 타입을 알아야 한다

### 전제 조건

- trait으로 타입-연산자 관계를 정의한다 ([[0006-trait-for-type-operator-relation]])
- trait을 상대 타입으로 매개변수화한다 ([[0018-parameterized-trait-for-type-pairs]])
- context 스키마가 리프 노드의 타입을 제공한다 ([[0025-context-schema-own-format]])

## 대안

### 반환 타입 없이 입력 호환성만 검증

- 설명: trait이 "이 연산이 가능하다"만 선언하고, 결과 타입은 런타임에만 알 수 있다
- 트레이드오프: 리프 노드 직접 연산만 타입 검증 가능하고, 중첩 표현식의 타입 추론이 불가능하다. `toNumber(user.age_string) > 18` 같은 표현식을 검증할 수 없다

## 영향

- [[trait]] - 반환 타입이 계약에 포함된다
- [[validator]] - 연산 결과의 타입을 알 수 있어 풀 타입 추론이 가능해진다
- [[evaluator]] - evaluator의 동작에는 변화가 없다. 이미 런타임에 결과를 산출하고 있다
