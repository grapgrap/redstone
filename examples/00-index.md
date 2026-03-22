# Redstone AST 컨셉 증명 예시

concepts와 decisions를 기반으로, 간단한 것부터 극단적으로 복잡한 것까지 AST를 실제로 작성하여 설계 결정의 실무 영향을 검증한다.

## 예시 목록

| # | 제목 | 복잡도 | 주요 검증 대상 |
|---|------|--------|----------------|
| 01 | [리터럴 값](./01-literal-value.md) | 최소 | 노드 구조, value 중첩 |
| 02 | [컨텍스트 참조](./02-context-reference.md) | 단순 | access/index 노드 분리 |
| 03 | [산술 + 비교](./03-arithmetic-comparison.md) | 단순 | trait 반환 타입 추론 |
| 04 | [Null 안전 논리](./04-null-safe-logic.md) | 중간 | optional 처리 비용, truthiness 제한 |
| 05 | [명시적 형변환](./05-explicit-type-conversion.md) | 중간 | From/TryFrom 경계, 함수-trait 연결 |
| 06 | [통화 비교](./06-currency-comparison.md) | 중간 | validator-runtime 간극 |
| 07 | [컬렉션 필터](./07-collection-filter.md) | 실용 | lambda, 함수 메타데이터, 제네릭 타입 추론 |
| 08 | [비즈니스 규칙](./08-business-rule.md) | 실용 | AST 크기, 복합 조건 |
| 09 | [중첩 컬렉션 파이프라인](./09-nested-collection-pipeline.md) | 극단 | lambda 중첩, 에러 위치, shadowing |
| 10 | [극단적 혼합 타입](./10-extreme-mixed-types.md) | 극단 | currency 내부 접근, 내로잉 부재, 정밀도 |

## 미결정 문제

### 노드 구조

1. **AST 노드의 위치 정보**: diagnostic이 에러 위치를 보고하려면 각 노드에 source location이 필요하다. 아직 결정되지 않았다 (09)

### 타입 시스템

2. **From과 TryFrom의 경계**: 가장 흔한 형변환(string → number)이 실패 가능(TryFrom)이다. From만으로는 실용적 형변환이 불충분하며, TryFrom의 실패 모델 결정이 시급하다 (05)

3. **currency 내부 속성 접근**: `.code`, `.amount`로 currency 값의 내부에 접근하는 것이 access 노드의 의미론에 포함되는가? 모든 구조체 타입(date, time, currency)의 내부 접근 규칙을 정해야 한다 (10)

4. **숫자 정밀도**: 금액 계산에서 부동소수점 오차가 실제로 발생한다. 보류 상태이지만 currency 연산과 직결된다 (10)

### Validator

5. **타입 내로잉 부재의 실무 영향**: 단축 평가로 null이 아님이 보장되는 분기에서도, validator는 여전히 `T | null`로 취급한다. 매번 coalesce를 중복 작성해야 한다 (10)

6. **함수 메타데이터의 형태**: filter, map, sum 등 컬렉션 함수의 제네릭 반환 타입, lambda body의 타입 제약 등을 표현하는 메타데이터 구조가 미정이다 (07, 09)

7. **lambda params의 타입 추론**: 함수의 첫 번째 인자(배열)의 요소 타입에서 lambda params의 타입을 추론하는 메커니즘이 필요하다 (07)

### 구조적 관심사

8. **and/or의 이항 vs 다항**: 다수 조건의 and/or가 깊은 이진 트리가 된다. 다항(variadic) 허용 여부 (10)

9. **lambda 스코프 shadowing**: 중첩 lambda에서 같은 파라미터 이름 사용 시 동작이 명시되지 않았다 (09)

10. **validator-runtime 간극 (currency)**: validator를 통과했지만 런타임에 실패하는 케이스가 존재한다. 이 간극의 전달 방식 (06)
