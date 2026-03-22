# 명시적 형변환

`toNumber(input.value) > threshold` — 문자열로 들어온 값을 숫자로 변환한 뒤 비교한다.

schema: `input.value`는 string, `threshold`는 number.

# AST

```json
{
  "type": "operator",
  "operator": ">",
  "left": {
    "type": "function",
    "name": "toNumber",
    "arguments": [
      {
        "type": "access",
        "object": { "type": "identifier", "name": "input" },
        "property": "value"
      }
    ]
  },
  "right": {
    "type": "identifier",
    "name": "threshold"
  }
}
```

- `toNumber` 함수: string → number 형변환. trait 기반(From<string, number>)이므로 validator가 정적 검증 가능
- `access` 노드: `input` 객체에서 `value` 속성 접근
- `>` 연산자: 변환된 number와 threshold(number)를 비교

## context 예시

```json
{
  "input": { "value": "150" },
  "threshold": 100
}
```

평가 결과: `true` (150 > 100)

## 총평

**형변환의 실패 모델이 미정이다.**

현재 결정(0024)에서 From은 "항상 성공"하고 TryFrom은 보류이다. 그런데 `toNumber("hello")`는 어떻게 되는가?

- From은 항상 성공한다고 선언했으므로, string → number가 From이라면 `"hello"`도 성공해야 한다. 이것은 `NaN`을 반환해야 하지만, NaN은 number에 포함되지 않는다(0022)
- 그렇다면 string → number는 From이 아니라 TryFrom이어야 한다. 하지만 TryFrom은 보류 상태이다

이것은 **From과 TryFrom의 경계가 실무에서 곧바로 부딪히는 문제**임을 보여준다. 형변환이 필요한 가장 흔한 시나리오(string → number)가 TryFrom 영역이라면, From만으로는 실용적인 형변환 함수를 제공하기 어렵다. 최소한 TryFrom의 실패 모델(null 반환? Result failure?)을 함께 결정해야 형변환 예시가 완성된다.

또한 **형변환 함수의 이름이 trait과 어떻게 연결되는지**도 미정이다. `toNumber`는 함수 이름이고, `From<string, number>`는 trait이다. 함수가 trait을 호출하는 것인지, 아니면 trait 구현 자체가 함수로 노출되는 것인지 — 이 연결 메커니즘이 정해지지 않았다.
