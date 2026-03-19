# container는 구조적 동등 비교만 지원한다

## 맥락

array와 object(container expression)에 어떤 연산자가 유효한지 결정해야 했다. container는 주로 함수와 속성 접근을 통해 사용되지만, 직접 비교가 필요한 경우가 있을 수 있다.

## 결정

container는 동등 비교(`==`, `!=`)만 지원한다. deep equal 방식의 구조적 동등 비교를 수행한다.

- array: 길이, 순서, 각 요소의 값이 모두 일치하면 동등
- object: 키-값 쌍이 모두 일치하면 동등 (키 순서 무관)
- 중첩된 구조는 재귀적으로 비교한다

순서 비교(`>`, `<`, `>=`, `<=`)와 산술 연산(`+`, `-` 등)은 지원하지 않는다.

### 제약 조건

- 대부분의 프로그래밍 언어가 container의 구조적 동등 비교를 지원하고, 순서 비교와 산술은 지원하지 않는다

### 전제 조건

- trait을 상대 타입으로 매개변수화한다 ([[0018-parameterized-trait-for-type-pairs]]). container의 동등 비교도 trait 구현으로 정의된다

## 대안

### container 연산자를 전혀 지원하지 않음

- 설명: container에 대한 모든 연산자를 에러로 처리하고, 함수로만 다룸
- 트레이드오프: 두 배열이 같은지 확인하는 단순한 표현이 불가능해진다

## 영향

- [[trait]] - array와 object가 동등 비교 trait을 구현한다 (Equatable<Self>)
- [[evaluator]] - container 동등 비교 시 deep equal을 수행한다
