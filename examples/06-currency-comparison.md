# 통화 비교

`order.total > limit` — 두 통화 값을 비교한다. 동종 통화만 유효하다.

schema: `order.total`은 currency, `limit`은 currency.

# AST

```json
{
  "type": "operator",
  "operator": ">",
  "left": {
    "type": "access",
    "object": { "type": "identifier", "name": "order" },
    "property": "total"
  },
  "right": {
    "type": "identifier",
    "name": "limit"
  }
}
```

- `>` 연산자: currency 간 비교. trait `Comparable<currency, currency> → boolean`
- validator는 타입 수준에서 currency > currency가 유효함을 확인한다
- 하지만 통화 코드 일치 여부는 런타임에만 확인 가능하다

## context 예시 — 성공

```json
{
  "order": { "total": { "amount": 50000, "code": "KRW" } },
  "limit": { "amount": 30000, "code": "KRW" }
}
```

평가 결과: `true` (50000 > 30000, 동종 KRW)

## context 예시 — 런타임 에러

```json
{
  "order": { "total": { "amount": 500, "code": "USD" } },
  "limit": { "amount": 30000, "code": "KRW" }
}
```

평가 결과: **Result failure** — 이종 통화 비교 (USD vs KRW)

## 총평

**Validator의 정적 검증과 런타임 에러 사이에 간극이 있다.**

validator는 `currency > currency`가 trait으로 정의되어 있으므로 이 표현식을 **유효**하다고 판단한다. 하지만 실제로는 통화 코드가 다르면 런타임 에러가 발생한다(0015). 이것은 의도된 설계(통화 코드는 런타임 데이터)이지만, 다음 질문을 남긴다:

1. **사용자 경험**: validator를 통과했지만 런타임에 실패하는 표현식이 존재한다. 비전공자 사용자는 "검증 통과 = 안전"이라고 기대할 수 있다. 이 간극을 어떻게 전달할 것인가?
2. **schema 확장 가능성**: 만약 schema가 `{ "type": "currency", "code": "KRW" }`처럼 통화 코드를 포함할 수 있다면, validator가 이종 통화 비교를 정적으로 잡을 수 있다. 이것은 schema 설계의 확장 여부에 달려 있다
3. **currency 산술도 동일한 문제**: `order.total + bonus`(currency + currency)도 동종일 때만 유효하다. 비교뿐 아니라 산술 연산 전반에서 같은 간극이 발생한다

이것은 currency 타입 고유의 문제이다. number, string, date 등 다른 타입에서는 validator의 정적 검증과 런타임 동작이 일치한다.
