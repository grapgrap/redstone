# 이름 해석 실패는 null을 반환한다

## 맥락

evaluator가 identifier 노드를 context/scope에서 해석할 때, 해당 이름이 존재하지 않는 경우의 동작을 결정해야 했다. 속성 접근 체인에서 중간 값이 없는 경우도 동일한 문제이다.

## 결정

이름 해석 실패 시 null을 반환한다.

- 루트 identifier가 context에 없음 → null
- 속성 접근에서 해당 속성이 없음 → null
- null에 대한 속성 접근 → null (전파)

### 제약 조건

- validator는 identifier를 정적으로 검증할 수 없다 (런타임 데이터에 의존하므로), 이름 해석 실패를 사전에 방지할 계층이 없다

### 전제 조건

- null은 falsy로 판정된다 ([[0016-truthiness-boolean-and-null-only]]). 이름 해석 실패로 발생한 null을 `!= null` 비교나 논리 연산의 단축 평가로 자연스럽게 처리할 수 있다

## 대안

### 에러 반환

- 설명: 이름이 없으면 Result failure를 반환한다
- 트레이드오프: 선택적 데이터 접근이 어려워진다. 에러를 피하기 위한 별도 메커니즘(optional chaining 등)을 도입하면 결국 null 반환을 부분 채택하는 것이므로 선택이 흐려진다

## 영향

- [[evaluator]] - identifier 해석과 속성 접근에서 실패 시 null을 반환한다
- [[context]] - context에 없는 이름에 대한 해석 결과가 null로 정의된다
