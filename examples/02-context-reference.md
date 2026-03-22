# 컨텍스트 참조 (속성 접근 체인)

`user.address.city` — 컨텍스트 데이터의 중첩 속성에 접근한다.

# AST

```json
{
  "type": "access",
  "object": {
    "type": "access",
    "object": { "type": "identifier", "name": "user" },
    "property": "address"
  },
  "property": "city"
}
```

- `identifier` 노드: 컨텍스트/스코프에서 이름을 해석하는 시작점. `user`를 컨텍스트에서 찾는다
- `access` 노드: `object`(표현식)를 평가한 뒤 `property`(문자열)로 속성을 접근한다
- 체인 구조: 안쪽 access가 `user.address`를 해석하고, 바깥 access가 그 결과에서 `city`를 접근한다

## context 예시

```json
{
  "user": {
    "address": {
      "city": "서울"
    }
  }
}
```

평가 결과: `"서울"` (string)

## 배열 인덱스 접근 (`user.orders[0].amount`)

```json
{
  "type": "access",
  "object": {
    "type": "index",
    "object": {
      "type": "access",
      "object": { "type": "identifier", "name": "user" },
      "property": "orders"
    },
    "index": { "type": "number", "value": 0 }
  },
  "property": "amount"
}
```

- `index` 노드: `object`(표현식)를 평가한 뒤 `index`(표현식)로 배열 요소를 접근한다
- access와 index가 혼합된 체인: `user` → `.orders` → `[0]` → `.amount`

## 총평

access/index 노드 분리(0029)로 각 노드의 역할이 필드 이름에서 즉시 읽힌다:
- `access`는 항상 `object` + `property`(문자열)
- `index`는 항상 `object` + `index`(표현식)
- `operator`는 항상 `left` + `right`(둘 다 표현식)

`type` 필드만으로 노드 구조를 결정할 수 있어 다국어 포팅에 유리하다.

**깊이 3 속성에서 3단 중첩**이 발생하는 것은 변함없다. `a.b.c.d.e` 같은 실무 참조는 5단 중첩이 된다. AST 자체의 특성이므로 불가피하지만, 빌더나 파서 없이 수작업으로 AST를 작성하기는 어렵다는 점이 확인된다.
