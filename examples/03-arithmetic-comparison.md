# 산술 + 비교 조합

`price * quantity > 100000` — 산술 결과를 비교하는 표현식.

# AST

```json
{
  "type": "operator",
  "operator": ">",
  "left": {
    "type": "operator",
    "operator": "*",
    "left": {
      "type": "identifier",
      "name": "price"
    },
    "right": {
      "type": "identifier",
      "name": "quantity"
    }
  },
  "right": {
    "type": "number",
    "value": 100000
  }
}
```

- `*` 연산자: `price`와 `quantity`를 곱한다. 둘 다 number일 때만 유효 (trait: `Arithmetic<number, number> → number`)
- `>` 연산자: 곱셈 결과(number)와 리터럴 100000을 비교한다 (trait: `Comparable<number, number> → boolean`)
- 타입 추론 흐름: identifier(`price`: number) × identifier(`quantity`: number) → number → number > number → boolean

## context 예시

```json
{
  "price": 2500,
  "quantity": 50
}
```

평가 결과: `true` (2500 * 50 = 125000 > 100000)

## 총평

산술 + 비교의 조합은 자연스럽다. trait 반환 타입(0027) 덕분에 `*`의 결과가 number임을 알 수 있고, `>`의 피연산자 타입 호환성도 정적 검증이 가능하다.

**단, `price`나 `quantity`가 schema에서 optional이면 문제가 복잡해진다.** optional 필드는 `T | null`로 취급되므로(0028), `null * number`는 trait이 정의되지 않아 에러이다. 이 경우 coalesce 등으로 null을 먼저 처리해야 하며, AST가 급격히 복잡해진다. 이 문제는 04번 예시에서 다룬다.
