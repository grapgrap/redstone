# 극단적 혼합 타입 표현식

"각 주문에 대해: 주문 날짜가 오늘 이전이고, 통화가 KRW이며, 할인 적용 후 금액이 임계값을 넘는 주문이 하나라도 있는가"

```
any(orders, order =>
  order.date < today
  and order.total.code == "KRW"
  and toNumber(coalesce(order.discountRate, "0")) > 0
  and order.total.amount * (1 - toNumber(order.discountRate) / 100) > threshold
)
```

schema: `orders`는 array of object. 각 order에 `date`(date), `total`(currency), `discountRate`(optional string). `today`는 date. `threshold`는 number.

# AST

```json
{
  "type": "function",
  "name": "any",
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
        "operator": "and",
        "left": {
          "type": "operator",
          "operator": "and",
          "left": {
            "type": "operator",
            "operator": "and",
            "left": {
              "type": "operator",
              "operator": "<",
              "left": {
                "type": "access",
                "object": { "type": "identifier", "name": "order" },
                "property": "date"
              },
              "right": {
                "type": "identifier",
                "name": "today"
              }
            },
            "right": {
              "type": "operator",
              "operator": "==",
              "left": {
                "type": "access",
                "object": {
                  "type": "access",
                  "object": { "type": "identifier", "name": "order" },
                  "property": "total"
                },
                "property": "code"
              },
              "right": {
                "type": "string",
                "value": "KRW"
              }
            }
          },
          "right": {
            "type": "operator",
            "operator": ">",
            "left": {
              "type": "function",
              "name": "toNumber",
              "arguments": [
                {
                  "type": "function",
                  "name": "coalesce",
                  "arguments": [
                    {
                      "type": "access",
                      "object": { "type": "identifier", "name": "order" },
                      "property": "discountRate"
                    },
                    {
                      "type": "string",
                      "value": "0"
                    }
                  ]
                }
              ]
            },
            "right": {
              "type": "number",
              "value": 0
            }
          }
        },
        "right": {
          "type": "operator",
          "operator": ">",
          "left": {
            "type": "operator",
            "operator": "*",
            "left": {
              "type": "access",
              "object": {
                "type": "access",
                "object": { "type": "identifier", "name": "order" },
                "property": "total"
              },
              "property": "amount"
            },
            "right": {
              "type": "operator",
              "operator": "-",
              "left": {
                "type": "number",
                "value": 1
              },
              "right": {
                "type": "operator",
                "operator": "/",
                "left": {
                  "type": "function",
                  "name": "toNumber",
                  "arguments": [
                    {
                      "type": "access",
                      "object": { "type": "identifier", "name": "order" },
                      "property": "discountRate"
                    }
                  ]
                },
                "right": {
                  "type": "number",
                  "value": 100
                }
              }
            }
          },
          "right": {
            "type": "identifier",
            "name": "threshold"
          }
        }
      }
    }
  ]
}
```

- `any` 함수: 배열에서 하나라도 lambda가 true를 반환하면 true
- 4개의 `and` 조건: date 비교, 통화코드 확인, 할인율 존재 확인, 할인 후 금액 비교
- `order.total.code`: currency 값의 내부 속성(`code`)에 access 노드 체인으로 접근
- `toNumber(coalesce(order.discountRate, "0"))`: optional string → null 처리 → number 변환 — 2단 함수 중첩
- `order.total.amount * (1 - toNumber(order.discountRate) / 100)`: 산술 3단 중첩

## context 예시

```json
{
  "orders": [
    {
      "date": { "date": "2024-01-10", "timezone": "Asia/Seoul" },
      "total": { "amount": 100000, "code": "KRW" },
      "discountRate": "15"
    }
  ],
  "today": { "date": "2024-01-15", "timezone": "Asia/Seoul" },
  "threshold": 80000
}
```

평가 과정:
1. order.date < today → 2024-01-10 < 2024-01-15 → true
2. order.total.code == "KRW" → true
3. toNumber(coalesce("15", "0")) > 0 → toNumber("15") > 0 → 15 > 0 → true
4. 100000 * (1 - 15/100) → 100000 * 0.85 → 85000 > 80000 → true
5. true and true and true and true → `true`

## 총평

**약 120줄의 JSON. 현실적인 비즈니스 규칙이 AST로는 읽을 수 없는 수준에 이른다.**

**이 예시가 폭로하는 결정적 문제들:**

### 1. ~~currency 값의 내부 속성 접근~~ (해소됨)

access 노드는 type 내부 필드에도 동작한다 (0032, uniform access). `order.total.code`는 access 노드 체인으로 자연스럽게 표현되며, 어떤 필드가 유효한지는 type 정의가 결정한다. date의 `.timezone`, time의 `.time`도 동일하게 접근 가능하다.

### 2. ~~and의 좌결합 이진 트리~~ (해소됨)

모든 연산자는 이항(`left`/`right`) 구조를 유지한다 (0033). AST의 깊은 중첩은 주변 시스템(파서, 빌더)이 흡수한다. 구조적 일관성과 정규화 불필요라는 이점이 AST 크기 증가보다 크다.

### 3. 같은 경로의 반복 접근

`order.discountRate`가 coalesce 안과 산술식 안에서 **두 번** 등장한다. discountRate가 null일 때 coalesce로 처리했지만, 뒤쪽 산술식에서는 coalesce 없이 `toNumber(order.discountRate)`를 쓰고 있다. 단축 평가로 세 번째 and가 true(discountRate가 존재)일 때만 네 번째에 도달하지만 — **validator는 단축 평가를 고려하지 않는다(내로잉 미지원, 0028)**. validator 관점에서 `order.discountRate`는 여전히 `string | null`이고, `toNumber(null)`은 에러로 보고될 것이다.

이것은 **타입 내로잉 보류(0028)가 실무에서 어떤 영향을 미치는지**의 직접적 사례이다. 해결하려면 네 번째 조건에서도 coalesce를 써야 하고, AST는 더 커진다.

### 4. 부동소수점 정밀도

`100000 * (1 - 15/100)` — 15/100 = 0.15, 1 - 0.15 = 0.85, 100000 * 0.85 = 85000. 이 경우는 정확하지만, `100000 * (1 - 10/300)` 같은 계산에서는 부동소수점 오차가 발생한다. **숫자 정밀도에 대한 결정이 보류 상태**인데, 금액 계산에서는 이 문제가 실제로 발생한다.
