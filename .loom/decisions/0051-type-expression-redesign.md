# TypeExpression 재설계 — concrete/typeVar 분리, 구체적 컨테이너 타입

## 맥락

TypeExpression의 `typeReference`가 구체 타입("string")과 타입 변수("T")를 구분하지 않아, 의미가 다른 두 개념이 동일한 구조로 표현되었다. `parameterizedType`은 범용이지만 실제로는 array와 optional에서만 사용된다. 판별자가 `kind`로, 프로젝트의 `{ type }` 패턴과 불일치한다.

## 결정

TypeExpression을 5 variant로 재설계한다:

- `concrete` — 구체 타입 참조 ("string", "number" 등)
- `typeVar` — 타입 변수 ("T", "U" 등)
- `arrayOf` — 배열 타입 (element TypeExpression 포함)
- `optional` — 옵셔널 타입 (inner TypeExpression 포함)
- `lambda` — 람다 시그니처 (parameters, returnType)

판별자를 `kind` → `type`으로 통일한다.

### 제약 조건

- JSON 직렬화 가능해야 한다 (포팅 계약)
- FunctionSignature의 parameters와 returnType이 TypeExpression을 사용한다

### 전제 조건

- `parameterizedType`은 "array"와 "optional"에서만 사용됨 (확인 완료)
- 구체 타입과 타입 변수의 구분은 typechecker의 바인딩 로직에서 필수적

## 대안

### reference에 isVariable 플래그 추가

- 설명: `typeReference("T", { variable: true })`
- 트레이드오프: 구조적으로 다른 의미를 플래그로 구분하면, 소비 코드에서 항상 플래그를 확인해야 한다

### 문자열 + 객체 혼합 (TypeExpression = string | ...)

- 설명: 구체 타입은 문자열, 나머지는 객체
- 트레이드오프: 패턴 매칭의 일관성이 깨진다

## 영향

- [[type-system]] — TypeExpression 정의 변경
- [[function]] — FunctionSignature, builtins의 시그니처 표현 변경
- [[typechecker]] — resolveTypeExpression, bindTypeVariables 소비 코드 변경
