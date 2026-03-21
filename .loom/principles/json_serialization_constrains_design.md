# JSON Serialization Constrains Design

AST의 JSON-직렬화 가능 약속은 값 타입과 데이터 구조 설계를 직접 제약한다. 새로운 값이나 타입 도입 시 JSON 왕복(serialize → deserialize) 가능성을 초기에 확인해야 한다.

## 효과

- 설계 초기에 직렬화 호환성을 확인하면, 후반에 폐기-재설계하는 비용을 피한다
- 플랫폼 간 교환 포맷으로서의 AST 신뢰성이 유지된다

## 적용

- 새로운 값 타입, 리터럴, 노드를 제안할 때 → JSON으로 왕복 가능한가를 첫 번째 검증 항목으로 확인한다
- IEEE 754 특수 값(Infinity, NaN), undefined, Symbol 등 JSON 미지원 값에 주의한다

## 테스트

- 이 값을 `JSON.stringify` → `JSON.parse`로 왕복했을 때 정보가 보존되는가?
- 다른 플랫폼(Kotlin, Python 등)의 JSON 파서가 이 값을 올바르게 해석할 수 있는가?

## 경계

- 평가 결과(evaluation result)가 JSON 직렬화될 필요가 없는 맥락이라면, 이 제약은 적용되지 않는다
- 런타임 중간 값(스코프 바인딩 등)은 직렬화 대상이 아니므로 이 제약에서 자유롭다
