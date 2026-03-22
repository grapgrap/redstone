# 컬렉션 필터링

`filter(orders, order => order.status == "active")` — 배열에서 조건에 맞는 항목만 추출한다.

schema: `orders`는 array of object, 각 object에 `status`(string) 필드.

# AST

```json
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
}
```

- `filter` 함수: 첫 번째 인자(배열)를 순회하며, 두 번째 인자(lambda)가 true를 반환하는 항목만 남긴다
- `lambda` 노드: `params`에 `"order"`를 선언하여 스코프에 바인딩. `body`에서 `order`를 identifier로 참조
- `order.status`: lambda 스코프에서 `order`를 해석한 뒤 access 노드로 `status` 속성 접근
- `==` 연산자: string 동등 비교. `Equatable<string, string> → boolean`

## context 예시

```json
{
  "orders": [
    { "status": "active", "amount": 10000 },
    { "status": "cancelled", "amount": 5000 },
    { "status": "active", "amount": 20000 }
  ]
}
```

평가 결과: `[{ "status": "active", "amount": 10000 }, { "status": "active", "amount": 20000 }]`

## 총평

lambda 도입(0012)으로 컬렉션 연산이 깔끔하게 표현된다. 스코프 바인딩이 명시적이므로 중첩 시 이름 충돌도 방지된다.

**하지만 몇 가지 미결 사항이 드러난다:**

1. **filter의 반환 타입 추론**: `filter(array<T>, (T) → boolean) → array<T>`. validator가 이것을 추론하려면 함수 메타데이터에 제네릭 반환 타입 정보가 필요하다. 현재 함수 메타데이터의 구체적 형태가 정해지지 않았다

2. **lambda body의 타입 제약**: filter의 lambda는 boolean을 반환해야 한다. validator가 이것을 검증하려면 "두 번째 인자의 lambda body는 boolean이어야 한다"는 메타데이터가 필요하다. 이것 역시 함수 메타데이터의 설계 범위이다

3. **lambda params의 타입 추론**: `order`의 타입은 `orders` 배열의 요소 타입에서 추론되어야 한다. schema가 `orders: array<{ status: string, amount: number }>`라면, lambda 내에서 `order.status`가 string임을 알 수 있다. 이 추론 체인이 validator에서 어떻게 구현될지는 함수 메타데이터와 밀접하게 연관된다

요약하면, **함수 메타데이터의 설계**가 컬렉션 연산의 타입 안전성을 결정하는 핵심 변수이다.
