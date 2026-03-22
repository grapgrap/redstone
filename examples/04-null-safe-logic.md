# Optional 필드의 안전한 논리 연산

`isActive and (coalesce(age, 0) > 18)` — optional 필드를 안전하게 처리한 뒤 논리 연산에 사용한다.

schema에서 `isActive`는 boolean, `age`는 optional number(= number | null)라고 가정한다.

# AST

```json
{
  "type": "operator",
  "operator": "and",
  "left": {
    "type": "identifier",
    "name": "isActive"
  },
  "right": {
    "type": "operator",
    "operator": ">",
    "left": {
      "type": "function",
      "name": "coalesce",
      "arguments": [
        {
          "type": "identifier",
          "name": "age"
        },
        {
          "type": "number",
          "value": 0
        }
      ]
    },
    "right": {
      "type": "number",
      "value": 18
    }
  }
}
```

- `and` 연산자: 단축 평가(0011). `isActive`가 false이면 right를 평가하지 않는다
- `coalesce` 함수: `age`가 null이면 0을 반환. `(T | null, T) → T` 시그니처. 결과 타입은 number
- `>` 연산자: coalesce 결과(number)와 18을 비교. `Comparable<number, number> → boolean`
- `and`의 피연산자: left는 boolean(isActive), right는 boolean(비교 결과). 둘 다 boolean이므로 유효

## context 예시

```json
{
  "isActive": true,
  "age": 25
}
```

평가 결과: `true`

```json
{
  "isActive": true
}
```

평가 결과: `true` (age가 없으므로 null → coalesce가 0 반환 → 0 > 18 → false → true and false → `false`)

아, 위 결과는 `false`이다. 수정:

평가 결과: `false` (true and false)

## 총평

**Null 처리가 AST 크기를 폭발적으로 늘린다.**

의도한 표현은 `isActive and age > 18`이지만, `age`가 optional이면 반드시 coalesce로 감싸야 한다. 이것은 올바른 설계(0028 — 코어는 엄격, 접근성은 주변 시스템)이지만, 실무 영향을 확인할 필요가 있다:

1. **AST 크기**: coalesce 하나가 function 노드 + 인자 2개를 추가한다. optional 필드가 여러 개면 AST가 급격히 커진다
2. **작성 부담**: 비전공자가 직접 AST를 작성하는 시나리오에서, optional 필드마다 coalesce를 추가해야 한다는 것은 주변 시스템(빌더, AI 어시스턴트)의 필수 지원 영역이 된다
3. **coalesce의 기본값 선택**: `coalesce(age, 0) > 18`에서 기본값 0은 "나이를 모르면 18세 미만으로 취급"이라는 비즈니스 의미를 내포한다. 이것이 적절한지는 도메인 판단이며, 시스템이 강제할 수 없다

**truthiness 제한도 영향을 준다.** `age > 18`의 결과는 boolean이므로 and의 피연산자로 유효하지만, 만약 누군가 `count and ...`처럼 숫자를 직접 논리 연산에 쓰려 하면 에러이다(0016). 이것은 의도된 설계이지만, "0이면 false"라는 직관에 익숙한 사용자에게는 혼란이 될 수 있다. 역시 주변 시스템의 안내가 필요하다.
