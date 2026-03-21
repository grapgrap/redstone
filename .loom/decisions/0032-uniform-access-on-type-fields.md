# access 노드는 type 내부 필드에 동작한다

## 맥락

`order.total.code`에서 첫 번째 access(`order` → `total`)는 context 데이터 탐색이고, 두 번째 access(`total` → `code`)는 currency 값의 내부 필드 추출이다. 같은 access 노드가 두 가지 다른 의미를 갖는 것처럼 보이는 문제가 있었다. 전용 접근 함수(`currencyCode()` 등)로 분리하는 방안과 access 노드가 양쪽 모두 처리하는 방안이 있었다.

## 결정

access 노드의 의미론은 하나이다: "대상의 속성을 읽는다". 어떤 속성이 유효한지는 대상의 type이 결정한다. context 객체의 속성 접근과 type 내부 필드 접근을 구분하지 않는다.

validator의 access 검증 흐름:

1. 대상의 type을 확인한다
2. 해당 type의 구조(필드 목록)를 조회한다
3. property가 해당 type에 존재하는지 검증한다
4. 필드의 type을 반환한다

이 흐름은 대상이 context 객체이든 구조체 타입(currency, date, time)이든 동일하다. context 객체의 경우 context schema에서, 구조체 타입의 경우 type 정의에서 구조를 조회한다.

### 제약 조건

- 대부분의 프로그래밍 언어에서 `.` 연산자는 대상 타입에 관계없이 동일하게 동작한다 (uniform access). 사용자에게 자연스럽다

### 전제 조건

- type이 구조(필드)를 선언한다 ([[0031-type-defines-structure-schema-references-type]])
- access와 index는 별도 노드 타입이다 ([[0029-access-index-separate-node-types]])

## 대안

### 전용 접근 함수

- 설명: `currencyCode(order.total)`, `amount(order.total)` 등 함수로 내부 필드에 접근한다. access 노드는 context 데이터 탐색 전용으로 한정한다
- 트레이드오프: access 노드의 의미론은 단순해지지만, 타입마다 접근 함수가 필요하여 함수가 폭발한다. 커스텀 타입 추가 시마다 접근 함수도 함께 등록해야 한다. `order.total.code`라는 자연스러운 접근을 포기한다

## 영향

- [[ast]] — access 노드가 type 내부 필드 접근에도 사용됨을 명시
- [[validator]] — access 검증 시 type 구조 조회 경로 추가
- [[type-system]] — type의 구조 선언이 access 노드 검증의 근거
