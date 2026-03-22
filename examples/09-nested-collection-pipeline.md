# 중첩 컬렉션 파이프라인

"활성 주문들 중에서 각 주문의 items 금액 합계를 구하고, 총합이 100만원을 넘는지 확인"

```
sum(map(filter(orders, order => order.status == "active"), order => sum(map(order.items, item => item.price * item.quantity)))) > 1000000
```

schema: `orders`는 array of object. 각 order에 `status`(string), `items`(array of object). 각 item에 `price`(number), `quantity`(number).

# AST

```json
{
  "type": "operator",
  "operator": ">",
  "left": {
    "type": "function",
    "name": "sum",
    "arguments": [
      {
        "type": "function",
        "name": "map",
        "arguments": [
          {
            "type": "function",
            "name": "filter",
            "arguments": [
              {
                "type": "identifier",
                "name": "orders"
              },
              {
                "type": "lambda",
                "params": ["order"],
                "body": {
                  "type": "operator",
                  "operator": "==",
                  "left": {
                    "type": "access",
                    "object": { "type": "identifier", "name": "order" },
                    "property": "status"
                  },
                  "right": {
                    "type": "string",
                    "value": "active"
                  }
                }
              }
            ]
          },
          {
            "type": "lambda",
            "params": ["order"],
            "body": {
              "type": "function",
              "name": "sum",
              "arguments": [
                {
                  "type": "function",
                  "name": "map",
                  "arguments": [
                    {
                      "type": "access",
                      "object": { "type": "identifier", "name": "order" },
                      "property": "items"
                    },
                    {
                      "type": "lambda",
                      "params": ["item"],
                      "body": {
                        "type": "operator",
                        "operator": "*",
                        "left": {
                          "type": "access",
                          "object": { "type": "identifier", "name": "item" },
                          "property": "price"
                        },
                        "right": {
                          "type": "access",
                          "object": { "type": "identifier", "name": "item" },
                          "property": "quantity"
                        }
                      }
                    }
                  ]
                }
              ]
            }
          }
        ]
      }
    ]
  },
  "right": {
    "type": "number",
    "value": 1000000
  }
}
```

- 3단 함수 중첩: `sum(map(filter(...), ...))` — 바깥에서 안쪽으로 filter → map → sum
- 2단 lambda 중첩: 바깥 lambda(`order`)와 안쪽 lambda(`item`). 렉시컬 스코프(0012)로 안쪽에서 `order`도 접근 가능
- 안쪽 파이프라인: `sum(map(order.items, item => item.price * item.quantity))` — 각 주문의 항목별 금액 합계
- 최종 비교: 전체 합계(number) > 1000000(number)

## context 예시

```json
{
  "orders": [
    {
      "status": "active",
      "items": [
        { "price": 25000, "quantity": 2 },
        { "price": 15000, "quantity": 1 }
      ]
    },
    {
      "status": "cancelled",
      "items": [
        { "price": 100000, "quantity": 5 }
      ]
    },
    {
      "status": "active",
      "items": [
        { "price": 500000, "quantity": 2 }
      ]
    }
  ]
}
```

평가 과정:
1. filter → active 주문 2개
2. 첫 번째 주문: map → [50000, 15000] → sum → 65000
3. 세 번째 주문: map → [1000000] → sum → 1000000
4. 바깥 map → [65000, 1000000] → sum → 1065000
5. 1065000 > 1000000 → `true`

## 총평

**JSON이 약 80줄이다.** 텍스트로는 한 줄인 표현식이 AST로는 거의 80줄에 달한다. 이것은 극단적이지만 비현실적이지 않다 — 이커머스 도메인에서 "활성 주문의 총 매출" 같은 질의는 흔하다.

**드러나는 문제들:**

1. **lambda 파라미터 이름의 재사용**: 바깥 map의 lambda와 filter의 lambda 모두 `"order"`를 params로 사용한다. 이것이 같은 스코프 수준인지, 다른 스코프인지 — lambda가 function의 서로 다른 arguments에 속하므로 동시에 활성화되지 않아 충돌은 없다. 하지만 만약 바깥 lambda 안에서 또 다른 lambda가 같은 이름을 쓰면 shadowing이 발생한다. **shadowing의 동작이 명시적으로 결정되지 않았다**

2. **타입 추론의 난이도**: validator가 이 표현식의 타입을 추론하려면 — filter의 반환 타입(array<T>), map의 반환 타입(array<U>), sum의 반환 타입(number)을 연쇄적으로 추론해야 한다. 함수 시그니처(0034)의 타입 파라미터 기반 제네릭과 단방향 해소 전략으로 이 추론 체인이 가능하다. 구현의 복잡도는 높지만 설계적으로는 해소되었다

3. **에러 위치 보고**: 만약 `item.price`가 string이어서 `*` 연산이 실패하면, diagnostic의 위치 정보가 3단 중첩 안쪽의 lambda body 안을 가리켜야 한다. **AST 노드의 위치 정보(source location) 표현이 결정되지 않았다** — diagnostic이 "어디서" 문제가 발생했는지 어떻게 표현하는가?

4. **빈 배열 경계 조건**: filter 결과가 빈 배열이면 map도 빈 배열, sum은 0을 반환해야 한다. `sum([])`의 동작이 내장 함수 명세에 정의되어야 한다

5. **다국어 포팅 복잡도**: 이 수준의 표현식을 Kotlin 등에서 동일하게 평가하려면, lambda 스코프 관리, 고차 함수의 반복 평가, 제네릭 타입 추론 등이 모두 포팅 대상이다. 공유 JSON 테스트 스위트의 커버리지가 이 수준까지 도달해야 한다
