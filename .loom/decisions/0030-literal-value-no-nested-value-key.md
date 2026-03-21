# 리터럴 value의 내부 필드에 "value"를 사용하지 않는다

## 맥락

리터럴 노드는 `{ "type": ..., "value": ... }` 형태를 따른다. date와 time의 value가 구조체일 때, 내부에도 `"value"` 키가 사용되어 `value.value`가 발생했다. `{ "type": "date", "value": { "value": "2024-01-15", "timezone": "Asia/Seoul" } }` — value 안에 value가 반복되어 혼란스럽다.

## 결정

`{ "type", "value" }` 패턴은 리터럴 노드의 보편적 형태로 유지한다. `value`는 해당 타입의 완결된 값을 표현한다. 구조체인 경우 내부 필드에 "value"를 사용하지 않고, 타입에 맞는 구체적 이름을 사용한다.

**변경 전:**

```json
{ "type": "date", "value": { "value": "2024-01-15", "timezone": "Asia/Seoul" } }
{ "type": "time", "value": { "value": "09:30:00", "timezone": "Asia/Seoul" } }
```

**변경 후:**

```json
{ "type": "date", "value": { "date": "2024-01-15", "timezone": "Asia/Seoul" } }
{ "type": "time", "value": { "time": "09:30:00", "timezone": "Asia/Seoul" } }
```

currency는 이미 `{ "amount", "code" }`로 문제가 없다.

### 제약 조건

- `{ "type", "value" }`는 리터럴 노드의 보편적 형태이다. value는 그것으로 종결된 값이어야 한다
- JSON 직렬화 가능해야 한다

### 전제 조건

- 리터럴은 `{ "type": ..., "value": ... }` 형태이다 ([[type-system]])
- 날짜/통화는 네이티브 값 타입이다 ([[0002-native-date-currency-types]])

## 대안

### 복합 값 타입을 평탄화 (value 래퍼 제거)

- 설명: `{ "type": "date", "date": "2024-01-15", "timezone": "Asia/Seoul" }` — value 없이 필드를 노드에 직접 인라인
- 트레이드오프: `{ "type", "value" }`라는 리터럴의 보편적 형태가 깨진다. 어떤 리터럴은 value가 있고 어떤 리터럴은 없는 이분법이 생긴다

### 현행 유지 (value.value 수용)

- 설명: `{ "type": "date", "value": { "value": "2024-01-15", "timezone": "Asia/Seoul" } }` 그대로
- 트레이드오프: value.value가 혼란스럽고, 다국어 포팅 시 내부 필드 접근이 `node.value.value`가 된다

## 영향

- [[type-system]] — date, time의 value 구조체에서 내부 "value" 키가 "date", "time"으로 변경된다
