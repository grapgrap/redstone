# Type System

AST 노드가 표현할 수 있는 값의 종류를 정의한다. 각 type은 자기 자신의 존재와 구조를 선언한다.

## 목적

표현식이 다루는 데이터의 형태를 명확히 하고, 플랫폼 간 일관된 값 표현을 보장한다.

### 핵심 시나리오

- 날짜와 통화를 네이티브 값으로 표현하면, 별도의 파싱/변환 없이 비교 연산을 수행할 수 있다
- JSON-직렬화된 AST를 다른 플랫폼에서 역직렬화해도 타입 정보가 보존된다
- 날짜/시간은 IANA 타임존 이름과 함께 저장하여 타임존 문맥을 보존한다
- 구조체 타입(currency, date, time)은 내부 필드를 선언하며, access 노드로 필드에 접근할 수 있다

## 동작 원리

### 역할

리터럴은 `{ "type": ..., "value": ... }` 형태로 표현된다. date/time/currency는 value가 구조체이다.

모든 값은 type이다. 내장 타입이든 커스텀 타입이든 동일한 등록 메커니즘으로 다룬다:

- **스칼라**: 내부 필드 없음 — string, number, boolean, null, datetime
- **구조체**: 내부 필드 있음 — currency, date, time
- **컨테이너**: `compound: true`로 등록. AST 리터럴로 나타나지 않으며 런타임 전용 — array, object

**Primitive Literal** — 순수 값

| type       | value 형태                             | 필드                          |
| ---------- | -------------------------------------- | ----------------------------- |
| `string`   | `"hello"`                              | 없음                          |
| `number`   | `42`, `3.14`                           | 없음. 유한한 숫자만 (Infinity/NaN 제외) |
| `boolean`  | `true`, `false`                        | 없음                          |
| `null`     | 없음                                   | 없음                          |
| `datetime` | `"2024-01-15T09:30:00Z"`                              | 없음. instant, UTC, ISO 8601 |
| `date`     | `{ "date": "2024-01-15", "timezone": "Asia/Seoul" }`  | date(string), timezone(string) |
| `time`     | `{ "time": "09:30:00", "timezone": "Asia/Seoul" }`    | time(string), timezone(string) |
| `currency` | `{ "amount": 1000, "code": "KRW" }`                   | amount(number), code(string)   |

**Container** — 런타임 값 전용 (AST 표현식 노드로는 존재하지 않음)

| type     | 키           | 내용                     |
| -------- | ------------ | ------------------------ |
| `array`  | `items`      | 값의 배열                |
| `object` | `properties` | 이름-값 쌍              |

### 핵심 동작

- Primitive: 자기 자신으로 평가된다
- Container: context에서 참조되어 런타임에 사용된다. AST에서 인라인으로 구성하지 않는다
- Container는 동등 비교(deep equal)를 지원한다. array는 순서와 요소가 일치해야 동등하고, object는 키-값 쌍이 일치하면 동등하다 (키 순서 무관)
- 구조체 타입의 필드는 access 노드로 접근 가능하다. 어떤 필드가 유효한지는 type 정의가 결정한다

## 트레이드오프

- 형변환(타입 간 변환)은 trait 기반 구조적 계약으로 정의된다. 암묵적 형변환은 없으며, 형변환은 항상 성공한다. 정보 손실 변환(lossy)은 허용한다
- 값 변환(타임존 변환, 환율 변환 등 타입은 유지하고 값을 변환하는 것)은 함수로 표현될 수 있다
- number는 유한한 숫자만 포함한다. JSON이 Infinity/NaN을 표현할 수 없으므로, AST의 JSON 직렬화 약속과 충돌을 방지한다
- type의 정의는 구조(필드)와 행위(trait)로 구성된다. 구조는 type 정의에 포함되어 정의 시점에 확정된다(닫힘). 행위는 trait으로 분리되어 외부에서 부착 가능하다(열림)
- type의 구조 선언은 [[schema]]에 속하지 않는다. type은 보편적(currency는 어디서든 동일)이고, schema는 type을 참조하여 특정 데이터 환경을 기술한다

## 관련 컨셉

- [[ast]] - 타입 시스템은 AST 리터럴 노드의 형태를 정의한다
- [[trait]] - 타입이 trait을 구현하여 연산자 지원을 선언한다 (행위)
- [[schema]] - schema는 type을 참조하여 데이터의 형태를 기술한다. type은 schema 없이도 존재한다
- [[validator]] - type의 구조 정보를 사용하여 access 노드의 필드 접근을 검증한다
