# 실무 비즈니스 규칙

"VIP 회원이고, 주문 총액이 50,000원 이상이거나, 구매 횟수가 10회 이상이면 할인 적용"

```
user.grade == "vip" and (order.total >= 50000 or user.purchaseCount >= 10)
```

schema: `user.grade`는 string, `order.total`은 number, `user.purchaseCount`는 optional number.

# AST

```json
{
  "type": "operator",
  "operator": "and",
  "left": {
    "type": "operator",
    "operator": "==",
    "left": {
      "type": "access",
      "object": { "type": "identifier", "name": "user" },
      "property": "grade"
    },
    "right": {
      "type": "string",
      "value": "vip"
    }
  },
  "right": {
    "type": "operator",
    "operator": "or",
    "left": {
      "type": "operator",
      "operator": ">=",
      "left": {
        "type": "access",
        "object": { "type": "identifier", "name": "order" },
        "property": "total"
      },
      "right": {
        "type": "number",
        "value": 50000
      }
    },
    "right": {
      "type": "operator",
      "operator": ">=",
      "left": {
        "type": "function",
        "name": "coalesce",
        "arguments": [
          {
            "type": "access",
            "object": { "type": "identifier", "name": "user" },
            "property": "purchaseCount"
          },
          {
            "type": "number",
            "value": 0
          }
        ]
      },
      "right": {
        "type": "number",
        "value": 10
      }
    }
  }
}
```

- `and` + `or`: 단축 평가. `user.grade != "vip"`이면 or 이하를 평가하지 않는다
- `coalesce(user.purchaseCount, 0)`: purchaseCount가 optional이므로 null 안전 처리. 없으면 0으로
- access 노드 체인: `user.grade`, `order.total`, `user.purchaseCount` 각각 access 노드 1개
- `or`의 피연산자: left는 `>=` 결과(boolean), right도 `>=` 결과(boolean). `and`/`or`의 피연산자가 boolean인지 validator가 확인

## context 예시

```json
{
  "user": { "grade": "vip", "purchaseCount": 5 },
  "order": { "total": 60000 }
}
```

평가 결과: `true` (vip and (60000 >= 50000 or 5 >= 10) → true and (true or false) → true and true → true)

## 총평

한 줄짜리 비즈니스 규칙이 **약 45줄의 JSON**이 된다. 이것은 AST 기반 설계의 본질적 비용이며, 텍스트 파서나 비주얼 빌더 없이는 사람이 직접 다루기 어려운 수준이다.

**드러나는 구조적 문제들:**

1. **optional 필드 하나가 AST의 1/3을 차지한다**: `purchaseCount`가 optional이라서 coalesce를 감싼 부분이 전체 AST에서 큰 비중을 차지한다. 실무에서 optional 필드는 흔하므로, 대부분의 비즈니스 규칙이 이 정도 이상의 크기가 될 것이다

2. **and/or의 피연산자 타입 제약의 실무 영향**: `or`의 양 피연산자가 비교 연산(boolean)이어야 한다. `user.purchaseCount >= 10`이 그 자체로 boolean을 반환하므로 자연스럽지만, 만약 누군가 `user.grade == "vip" and order.total`처럼 작성하면 — order.total은 number이므로 에러이다. 이 에러 메시지가 비전공자에게 직관적이어야 한다

3. **중복 속성 접근**: `user`에 대한 identifier + access가 두 번 반복된다 (`user.grade`, `user.purchaseCount`). 이것은 AST의 특성이지만, 같은 컨텍스트 경로를 반복 해석하는 것이 evaluator 성능에 영향을 줄 수 있다. 최적화는 구현 단계의 관심사이다
