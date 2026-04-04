# 제네릭 바인딩 수정 — checkFunction에서 스키마 조회

## 맥락

`bindTypeVariables`가 `parameterized` (→ `arrayOf`) 내부로 재귀하지 않아, `filter(orders, x => ...)` 호출 시 T가 바인딩되지 않았다. 근본 원인은 typechecker가 타입을 문자열("array")로 추적하여 요소 타입 정보가 유실되는 것이다.

## 결정

checkFunction에서 비람다 인자의 타입 변수를 바인딩할 때, `findSchemaFieldByExpr`로 스키마 필드를 조회하여 요소 타입을 추출한다. `bindTypeVariables`를 재귀 가능하게 확장하되, 요소 타입 정보는 호출자(checkFunction)가 제공한다.

### 제약 조건

- CheckResult의 type은 string으로 유지 (변경 범위 제한)
- `findSchemaFieldByExpr` 인프라가 이미 존재 (checkIndex에서 사용 중)

### 전제 조건

- 스키마의 ArraySchemaField가 elementType을 보유한다
- 람다 스코프의 변수는 스키마 조회 대상이 아니다 (findSchemaFieldByExpr가 이미 처리)

## 대안

### CheckResult를 풍부하게 (schemaField 포함)

- 설명: `{ type: string, schemaField?: SchemaField }`
- 트레이드오프: 변경 범위가 모든 checkNode 호출자로 확대. 현재 필요 이상

### 내부 타입도 TypeExpression으로 교체

- 설명: checkNode가 string 대신 TypeExpression 반환
- 트레이드오프: 전면 재작성. 옵션 가치는 있으나 현재 scope 초과

## 영향

- [[typechecker]] — checkFunction, bindTypeVariables 변경
