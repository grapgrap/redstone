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

함수 시그니처(0034)의 도입으로 컬렉션 연산의 타입 안전성이 확보된다:

1. **filter의 반환 타입 추론**: 시그니처 `filter<T>: (array<T>, (T) → boolean) → array<T>`에서 첫 인자의 구체 타입으로 `T`를 해소하고, 반환 타입 `array<T>`를 추론한다
2. **lambda body의 타입 제약**: 시그니처의 람다 타입 `(T) → boolean`이 body의 반환 타입이 boolean이어야 함을 선언한다. validator가 이를 검증한다
3. **lambda params의 타입 추론**: `T`가 해소된 후 lambda params에 전파된다. `orders: array<Order>`이면 `order`의 타입은 `Order`로 결정된다
