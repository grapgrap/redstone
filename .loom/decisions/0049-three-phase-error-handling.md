# 3단계 에러 처리 — typecheck, validate, evaluate

## 맥락

evaluator 코드의 상당 부분이 런타임 타입 가드(타입 불일치 검출, 레지스트리 해소 실패)로 이루어져 있었다. 이 코드들은 validator가 이미 정적으로 잡을 수 있는 것이거나, context가 schema를 준수하면 도달할 수 없는 분기였다. evaluator가 "평가기인데 검증기처럼 읽힌다"는 문제 인식에서 출발했다.

context-schema 정합성은 evaluator의 관심사가 아니라, 사전에 별도 단계로 검증되어야 한다는 판단이 내려졌다.

## 결정

기존 2단계(validate + evaluate)를 3단계로 진화시킨다:

1. **typecheck**: AST의 구조와 타입 정합성을 정적 분석한다. schema 필수
2. **validate**: context 데이터가 schema를 준수하는지 검증한다
3. **evaluate**: 유효한 입력을 전제하고 평가만 수행한다

```
typecheck(expression, schema, registries) → Diagnostic[]
validate(context, schema)                 → Diagnostic[]
evaluate(expression, context, registries) → Result
```

evaluator의 계약이 변경된다: "유효한 입력을 전제한다." 타입 에러, 레지스트리 해소 실패는 evaluator가 리포팅하지 않는다. evaluator의 Failure는 런타임에서만 발견되는 에러(0 나누기, 이종 통화 비교, 구현 예외)로 한정된다.

### 제약 조건

- 세 단계는 실행상 독립적이다. 코드 의존 없이 각자의 입력을 받아 각자의 출력을 생산한다
- evaluator를 validation 없이 호출하면, 유효하지 않은 입력에 대한 동작은 미정의이다
- Failure의 category 필드는 유지한다. 현재 "runtime"만 남지만, 포팅 계약으로서 확장 가능성을 보존한다

### 전제 조건

- typecheck가 AST의 모든 구조적·타입 오류를 잡는다 (schema 필수)
- validate가 context의 모든 schema 위반을 잡는다
- 두 단계를 통과한 입력에 대해, evaluator에서 타입 불일치가 발생하지 않는다

## 대안

### 2단계 유지 + evaluator 방어적 코드 유지

- 설명: 현재 구조를 유지. evaluator가 모든 에러를 스스로 감지하고 리포팅
- 트레이드오프: evaluator가 독립적이지만, 평가 로직과 검증 로직이 혼재하여 evaluator의 핵심 관심사가 흐려진다. validator와 중복 검증이 발생한다

### context validation을 evaluator에 내장

- 설명: evaluator가 실행 시작 시 context를 schema에 대해 검증한 후 평가
- 트레이드오프: evaluator가 schema에 의존하게 된다. evaluator의 관심사(값 연산)와 다른 관심사(데이터 검증)가 섞인다

## 영향

- [[evaluator]] — 계약 변경: 유효 입력 전제. 타입/해소 에러 분기 제거. Failure는 런타임 에러만
- [[typechecker]] — validator에서 개명. schema 필수화
- [[validator]] — 새 concept: context-schema 정합성 검증
- 0007 — 이 결정으로 진화됨
- 0048 — 독립성 원칙은 세 소비자로 확장됨
