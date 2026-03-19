# 0으로 나누기는 에러다

## 맥락

산술 연산의 경계 조건으로, `1 / 0`의 동작을 결정해야 했다. 초기에는 IEEE 754를 따라 Infinity를 반환하기로 했으나(decision 0020), JSON이 Infinity와 NaN을 표현할 수 없어 AST의 JSON 직렬화 약속과 충돌함이 발견되었다.

## 결정

0으로 나누기는 에러(Result failure)를 반환한다. Infinity와 NaN은 number 타입에 포함되지 않는다.

### 제약 조건

- AST는 JSON-직렬화 가능해야 한다. JSON은 Infinity/NaN을 표현할 수 없으므로, 이 값들이 시스템에 존재하면 직렬화 약속이 깨진다
- NaN은 Infinity의 파생 결과(`0/0`, `Infinity - Infinity`)이므로, Infinity를 배제하면 NaN도 함께 배제된다

### 전제 조건

- AST는 JSON-직렬화 가능한 표현식 트리이다 ([[0001-ast-centric-design]])
- 에러는 Result 타입으로 반환한다 ([[0007-two-phase-error-handling]])

## 대안

### Infinity 반환 (IEEE 754)

- 설명: 플랫폼의 부동소수점 기본 동작을 따른다
- 트레이드오프: JSON 직렬화 불가. NaN이 따라오며, NaN의 동작(`NaN == NaN` → false)은 비전공자에게 혼란스럽다

## 영향

- [[evaluator]] - 나누기 연산에서 제수가 0이면 Result failure를 반환한다
- [[type-system]] - number 타입은 유한한 숫자 값만 포함한다
