# Validator

context 데이터가 schema를 준수하는지 검증하는 데이터 검증기.

## 목적

evaluator에 전달되는 context 데이터가 schema가 기술하는 형태와 일치하는지 실행 전에 확인한다.

### 핵심 시나리오

- context 데이터를 schema에 대해 validate하면, 모든 불일치를 diagnostic 목록으로 받는다
- 필수 필드 누락, 타입 불일치, 중첩 구조 오류를 한 번에 수집한다
- typecheck와 validate를 모두 통과하면, evaluator가 타입 불일치 없이 평가할 수 있다

## 동작 원리

### 역할

- diagnostic: 개별 불일치를 카테고리 + 위치 + 맥락으로 표현한다
- schema 순회: schema의 필드를 탐색하며 context 데이터를 대조한다

### 핵심 동작

- 필수 필드 존재 여부: schema에 선언된 필수(non-optional) 필드가 context에 존재하는지
- 값 타입 일치: context 값의 type이 schema가 선언한 타입과 일치하는지
- enum 값 일치: enum 필드의 값이 허용된 값 목록에 포함되는지
- 중첩 object: 재귀적으로 하위 필드를 검증한다
- 중첩 array: 배열의 각 요소가 elementType을 준수하는지 검증한다
- optional 필드: 값이 없거나(context에 미존재) null이면 통과. 존재하면 타입이 일치해야 한다

모든 불일치를 수집하여 diagnostic 목록으로 반환한다. 첫 에러에서 멈추지 않는다.

## 트레이드오프

- validator는 schema만 필요하다. Value가 자체적으로 type 필드를 가지므로, TypeRegistry 없이 스키마 대조가 가능하다
- AST의 정합성은 validator의 범위가 아니다. 이것은 [[typechecker]]의 책임이다

## 관련 컨셉

- [[schema]] - validator의 기준. 형태를 기술하는 기술서
- [[context]] - validator의 검증 대상. 데이터 환경
- [[typechecker]] - AST를 검증하는 독립적인 소비자
- [[evaluator]] - validator를 통과한 context를 입력으로 받는 소비자
