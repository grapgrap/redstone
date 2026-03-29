# sugar operator(contains)를 registry 기반으로 전환

## 맥락

contains 연산자는 evaluator와 infer에 하드코딩되어 있었다. 새 sugar operator를 추가하려면 evaluator와 infer 모두를 수정해야 했고, "추가되는 항목 단위로 변경이 격리"되지 않았다.

## 결정

contains를 operator registry에 등록하는 방식으로 전환한다.

- StringContains: `operands: ["string", "string"]` — 정확 매칭
- ArrayContains: `operands: ["array"]` — left type만 매칭, right type은 무관
- registry lookup이 정확 매칭 실패 시 operands 길이를 줄여 점진적 매칭
- OperatorDefinition에 `inferOperands` 콜백 추가 — 커스텀 타입 검증을 정의에 격리 (에러 문자열 반환으로 validator 모듈 순환 의존 회피)

### 제약 조건

- `inferOperands`는 Implementation(OperatorDefinition)에 속한다. Declaration에는 포함되지 않는다
- registry의 점진적 매칭은 operands 배열 길이를 앞에서부터 줄이는 방식. left/right 구분 없음

### 전제 조건

- operator registry가 operands 배열의 join으로 키를 생성하여, 길이 축소 시 자연스럽게 부분 매칭이 된다

## 대안

### OperandType에 `*` 와일드카드 도입

- 설명: `operands: ["array", "*"]`로 right operand를 와일드카드 매칭
- 트레이드오프: 타입 시스템에 `*`라는 외래 개념이 누출된다. registry가 left/right를 구분하게 되어 operands 배열의 위치 독립 설계가 깨진다. 실제로 구현 후 제거했다

## 영향

- [[operator]] — OperatorDefinition에 inferOperands 콜백 추가
- operator/contains.ts 신설 (StringContains, ArrayContains)
- evaluator — contains 하드코딩 제거, binary default 경로로 처리
- infer — contains 하드코딩 제거, inferOperands 콜백으로 타입 검증
