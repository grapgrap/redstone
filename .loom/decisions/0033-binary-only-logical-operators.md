# 논리 연산자는 이항(binary)을 유지한다

## 맥락

예시 10에서 `A and B and C and D`가 3단 중첩 좌결합 이진 트리로 표현되어 AST가 비대해지는 문제가 드러났다. 다항(variadic) 연산자(`{ "operator": "and", "operands": [A, B, C, D] }`)를 도입하면 AST를 평탄화할 수 있다. JsonLogic, MongoDB, Python AST 등이 이 방식을 채택하고 있다. 반면 대부분의 범용 프로그래밍 언어(JavaScript, Go, Rust)는 이항을 유지한다.

## 결정

and/or를 포함한 모든 연산자는 이항(`left`/`right`) 구조를 유지한다. 다항 연산자를 도입하지 않는다.

### 근거

- **구조적 일관성**: 모든 operator 노드가 `left`/`right`로 통일된다. evaluator, validator, 다국어 포팅에서 operator 디스패치가 단일 형태로 유지된다
- **정규화 불필요**: 이항이면 `A and B and C`의 AST 표현이 하나뿐이다. 다항은 `and([A, B, C])`와 `and([A, and([B, C])])`가 공존할 수 있어 정규화 비용이 발생한다
- **경계 문제 회피**: and/or만 다항이면 "왜 `+`는 안 되는가"라는 경계 질문이 생긴다. 이항으로 통일하면 이 질문 자체가 없다
- **코어 안정성 우선**: AST의 JSON 크기와 사용자 인지 복잡도는 주변 시스템(텍스트 파서, 비주얼 빌더)으로 해결한다. 코어의 구조적 안전성을 접근성 이유로 타협하지 않는다

### 제약 조건

- AST를 직접 작성하는 환경에서 다수 조건의 and/or는 깊은 중첩이 된다. 이 비용은 텍스트 파서(후속, [[0001-ast-centric-design]]) 또는 빌더 도구로 흡수한다

## 대안

### 다항(variadic) 연산자

- 설명: and/or에 한해 `operands: [...]` 배열을 허용한다. JsonLogic, MongoDB 방식
- 트레이드오프: AST가 평탄해지고 JSON 크기가 줄지만, operator 노드 구조가 이원화되고, 정규화 규칙이 필요하며, 다국어 포팅마다 분기 로직이 추가된다

## 영향

- [[operator]] — 모든 연산자가 이항 구조임을 재확인
- [[ast]] — operator 노드의 `left`/`right` 구조가 예외 없이 적용됨
