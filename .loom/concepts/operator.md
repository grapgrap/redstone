# Operator

AST에 별도 노드로 존재하는 연산 기호. trait에 의해 그룹화되며, 신택스 슈거 연산자도 포함된다.

## 목적

값 간의 연산 관계(산술, 비교, 논리)를 표현한다.

### 핵심 시나리오

- `price * quantity`를 AST로 표현하면, evaluator가 산술 연산을 수행한다
- `total > 10000 and isActive`처럼 비교와 논리를 조합하면, evaluator가 trait 기반으로 평가한다

## 동작 원리

### 역할

| 범주      | 종류                              |
| --------- | --------------------------------- |
| 산술      | `+`, `-`, `*`, `/`, `%`          |
| 비교      | `==`, `!=`, `>`, `>=`, `<`, `<=` |
| 논리      | `and`, `or`, `not`                |

속성 접근(`.`)과 배열 인덱스 접근(`[]`)은 operator가 아닌 별도 노드 타입(access, index)이다.

### 핵심 동작

- 연산자는 피연산자(표현식 노드)를 받아 연산을 수행한다. 논리 연산자(`and`, `or`)는 단축 평가(short-circuit)를 수행하며, 피연산자는 boolean과 null만 허용한다
- 어떤 타입 쌍이 어떤 연산자를 지원하는지는 매개변수화된 trait이 정의한다
- 신택스 슈거 연산자(예: `contains`)도 operator registry에 등록된다. 타입 쌍이 다양한 경우(string+string, array+any) operands 배열 길이를 줄여 부분 매칭하고, `inferOperands` 콜백으로 커스텀 타입 검증을 정의에 격리한다
- 교차 타입 산술: `currency * number`(스케일링), `currency / number`(분할), `currency / currency`(비율 → number)처럼 서로 다른 타입 쌍의 연산도 trait으로 정의한다

## 트레이드오프

- 사용자 정의 연산자 오버로딩은 없다. 타입별 연산자 지원은 trait을 통해 선언한다 (trait 기반 다형성)

## 관련 컨셉

- [[ast]] - 연산자는 AST의 노드 타입 중 하나이다
- [[trait]] - 연산자를 그룹화하고 타입 쌍과의 관계를 정의한다
- [[function]] - 연산자와 대비되는 이름 기반 연산 표현
