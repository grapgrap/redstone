# 날짜와 통화를 네이티브 값 타입으로 지원

## 맥락

비즈니스 로직 표현에서 날짜와 통화는 빈번하게 등장하는 데이터 타입이다. 이를 문자열/숫자로 처리하면 비교 등의 연산에서 매번 변환이 필요하다.

## 결정

datetime, date, time, currency를 primitive literal로 지원한다.

- datetime: instant (UTC), ISO 8601 문자열
- date: 날짜 값 + IANA 타임존 (`{ "value": "2024-01-15", "timezone": "Asia/Seoul" }`)
- time: 시간 값 + IANA 타임존 (`{ "value": "09:30:00", "timezone": "Asia/Seoul" }`)
- currency: amount + 통화코드

현재는 비교 연산만 지원하며, 타임존 변환이나 환율 변환은 후속으로 한다. 타임존은 IANA 이름을 사용한다.

### 제약 조건

- datetime은 ISO 8601 UTC 형식
- date/time의 날짜·시간 값은 ISO 8601, 타임존은 IANA 이름 (예: `Asia/Seoul`)

### 전제 조건

- 비즈니스 로직 표현이 주 용도이므로 날짜/통화의 등장 빈도가 높다

## 대안

### 문자열로 표현하고 함수로 해석

- 설명: 날짜를 `"2024-01-15"`라는 string 리터럴로 저장하고, `parseDate()` 같은 함수로 해석
- 트레이드오프: 타입 정보가 AST에서 사라져 정적 분석이 불가능하고, 매번 파싱이 필요하다

## 영향

- [[type-system]] - primitive literal에 4개 타입이 추가된다
- [[evaluator]] - 날짜/통화 비교 로직을 내장해야 한다

## 보류 사항

- 이종 통화 비교 시 처리 방식 (에러, null, 불가 등) 미정
- 타임존 없는 순수 날짜(예: 생년월일) 표현 필요성 미정
