# 리터럴 값

가장 단순한 표현식. AST 노드 하나가 곧 표현식 전체이다.

# AST

```json
{
  "type": "number",
  "value": 42
}
```

- `type`: 값의 타입. 8종의 primitive literal 중 하나
- `value`: 타입에 대응하는 값

## 다른 리터럴 예시

```json
{
  "type": "boolean",
  "value": true
}
```

```json
{
  "type": "null"
}
```

```json
{
  "type": "currency",
  "value": { "amount": 15000, "code": "KRW" }
}
```

```json
{
  "type": "date",
  "value": { "date": "2024-01-15", "timezone": "Asia/Seoul" }
}
```

## 총평

리터럴은 자명하다. 노드 하나가 곧 값이고, 별도 해석이 필요 없다.

`{ "type", "value" }`는 모든 리터럴의 보편적 형태이며, `value`는 해당 타입의 완결된 값이다. 구조체 value의 내부 필드에는 "value"를 사용하지 않아(0030) `value.value` 문제를 피한다.
