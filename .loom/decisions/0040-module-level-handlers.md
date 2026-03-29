# evaluator/infer 핸들러를 모듈 레벨로 추출

## 맥락

Registries 파사드 도입 후, evaluator와 infer의 모든 노드 타입 핸들러(evalAccess, evalOperator, inferFunction 등)가 클로저 안에 선언되었다. 각 핸들러가 어떤 의존성(types, operators, functions 등)을 사용하는지 시그니처에서 보이지 않아, 구조의 이유를 파악하기 어려웠다.

## 결정

노드 타입 핸들러를 모듈 레벨 함수로 추출하고, 의존성을 파라미터로 명시한다. evaluate/infer 함수 안에는 재귀 함수(eval_/infer_)와 짧은 디스패처만 남긴다.

### 제약 조건

- 핸들러는 필요한 의존성만 파라미터로 받는다 (evalAccess는 types, evalOperator는 operators 등)
- 재귀 함수(eval_/infer_)는 클로저에 남는다 (상호 재귀를 위해 핸들러에 파라미터로 전달)
- 연산자 하위 분기(unary/short-circuit/contains/binary)는 evalOperator 안에 인라인 (하나의 관심사)

### 전제 조건

- Registries 파사드가 정적 의존성을 묶고 있어, 디스패처에서 개별 레지스트리를 꺼내 전달할 수 있다

## 대안

### 클로저 유지 + 주석으로 의존성 명시

- 설명: 핸들러를 클로저에 두되 각 함수 위에 사용하는 의존성을 주석으로 기록
- 트레이드오프: 주석은 코드와 동기화되지 않을 수 있으며, 타입 시스템이 강제하지 않음

## 영향

- [[evaluator]] — evalAccess, evalIndex, evalOperator, evalFunction, evalConversion이 모듈 레벨 함수
- [[validator]] — inferAccess, inferIndex, inferOperator, inferFunction, inferConversion이 모듈 레벨 함수
- 디스패처(eval_/infer_)가 각 핸들러의 의존성을 명시적으로 전달
