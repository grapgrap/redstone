# Context 스키마는 Redstone 자체 형식이다

## 맥락

validator가 표현식의 정적 검증을 수행하려면, context에 어떤 이름이 어떤 타입으로 존재하는지 알아야 한다. 이 형태 정보를 기술하는 스키마의 형식을 결정해야 했다. JSON Schema를 차용하는 방안과 Redstone 자체 형식을 만드는 방안이 있었다.

## 결정

Context 스키마를 Redstone 자체 형식으로 정의한다. JSON 직렬화 가능하며, JSON Schema와의 호환 레이어는 별도 관심사로 분리한다.

### 표현 범위

- 중첩 구조: context가 중첩 객체이므로 스키마도 구조를 반영한다
- optional: 필드의 존재 여부를 구분한다
- 배열 요소 타입: 배열이 담는 요소의 타입을 기술한다
- enum: 리터럴 값의 유한 집합을 표현한다 (general union은 보류)

### 확장성

스키마는 커스텀 타입에 열려 있다. 두 수준의 확장이 존재한다:

- Redstone 수준: 새로운 일급 타입이 Redstone에 추가될 때 (예: date, currency)
- 호스트 수준: Redstone을 사용하는 애플리케이션이 도메인 고유 타입을 추가할 때

### 제약 조건

- AST와 동일하게 JSON 직렬화 가능해야 한다 (다국어 포팅, 저장/전송)
- Redstone의 일급 타입(date, currency 등)을 일급으로 표현할 수 있어야 한다

### 전제 조건

- 컨텍스트를 단일 객체로 주입한다 ([[0005-single-object-context]])
- 날짜/통화를 네이티브 값 타입으로 다룬다 ([[0002-native-date-currency-types]])

## 대안

### JSON Schema 차용

- 설명: JSON Schema 명세를 그대로 또는 부분적으로 차용한다
- 트레이드오프: 생태계 활용이 가능하지만, date/currency 같은 Redstone 일급 타입이 JSON Schema에서는 일급이 아니다 (string + format으로 우회). jq 호환 레이어와 마찬가지로, 스키마도 자체 형식을 갖되 호환 레이어를 별도로 제공하는 방향이 일관적이다

## 영향

- [[schema]] - 새로운 컨셉으로 도입된다
- [[context]] - 스키마가 context의 형태를 기술하는 계층으로 추가된다
- [[validator]] - 스키마를 입력으로 받아 정적 검증 범위가 확장된다
