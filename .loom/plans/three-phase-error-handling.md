# 3단계 에러 처리 구현

decisions 0049, 0050 기반. 2단계(validate + evaluate) → 3단계(typecheck + validate + evaluate) 전환.

## 핵심 구조

```
typecheck(expression, schema, registries) → Diagnostic[]
validate(context, schema)                 → Diagnostic[]
evaluate(expression, context, registries) → Result
```

변경 범위:
- validator → typechecker 리네이밍 (디렉토리, 파일, 타입, 함수, 테스트)
- validator 신규 구현 (context-schema 정합성 검증)
- evaluator 재작성 (방어적 코드 제거, 유효 입력 전제)
- public API 갱신

## Phase 1 — typechecker 리네이밍 + schema 필수화

선행: 없음

- [x] 1-1. `src/validator/` → `src/typechecker/` 디렉토리 이동. validator.ts + infer.ts → typechecker.ts 단일 파일로 통합 (구조 검증 + 타입 추론 단일 패스)
- [x] 1-2. 함수·타입 개명: `validate()` → `typecheck(expression, schema, registries)`. 내부 함수 `check*` 패턴으로 통일
- [x] 1-3. lambda 위치 검증 추가: checkLambda가 top-level lambda를 에러로 리포팅. 함수 인자 위치의 lambda는 checkFunction → checkLambdaArg 경로로 처리
- [x] 1-4. `src/index.ts` — validator 섹션 → typechecker 섹션으로 교체
- [x] 1-5. `integration-typechecker.test.ts` 작성 (schema 필수, typecheck API). 기존 validator 테스트 제거

## Phase 2 — validator 신규 구현

선행: Phase 1 (디렉토리 이름 `src/validator/`가 비워져야 함)

- [x] 2-1. `src/validator/` 디렉토리 생성. model.ts, validator.ts, index.ts
- [x] 2-2. Diagnostic 모델: `ValidationDiagnostic { category, message, path: string }` — typechecker와 별도 타입. AST 노드가 아닌 context 데이터 경로를 가리킴
- [x] 2-3. `validate(context, schema) → ValidationDiagnostic[]` 구현. 필수 필드, 타입 일치, enum, 중첩 object/array 재귀, optional 처리
- [x] 2-4. `src/index.ts` — validator exports 추가
- [x] 2-5. `integration-validator.test.ts` 작성. 15개 테스트: 정상 통과(4), 필수 필드 누락(2), 타입 불일치(4), enum(2), array(2), 다중 에러 수집(1)

## Phase 3 — evaluator 재작성

선행: Phase 1 (typechecker가 타입 에러를 보장해야 evaluator에서 제거 가능). Phase 2와 병렬 가능

- [x] 3-1. 타입 에러 분기 제거: evaluateIndex, evaluateAnd/Or/Not의 타입 가드 제거. null 전파와 단축 평가 유지
- [x] 3-2. 레지스트리 해소 실패 분기 제거: lookup 결과에 `!` assertion. resolution 에러 카테고리 소멸
- [x] 3-3. lambda: body를 직접 평가하도록 변경 (typechecker가 위치 보장)
- [x] 3-4. EvaluatorDependencies: operatorRegistry/functionRegistry/conversionRegistry 유지 (Registries 파사드와 네이밍 차이는 후속 검토)
- [x] 3-5. 테스트: Error Propagation(resolution/type 에러) → Runtime Errors(division by zero, 이종 통화)로 교체

## Phase 4 — 통합

선행: Phase 1, 2, 3 모두 완료

- [x] 4-1. public API: typecheck, validate, evaluate 3단계가 src/index.ts에서 export됨. 각 단계별 테스트로 검증 완료
- [x] 4-2. 통합 검증: typecheck 19개 + validator 15개 + evaluator 51개 = 85개 테스트 전체 통과

## 의존관계

```
Phase 1 (typechecker 리네이밍)
    │
    ├──▶ Phase 2 (validator 신규)  ──┐
    │                                 ├──▶ Phase 4 (통합)
    └──▶ Phase 3 (evaluator 재작성) ─┘
```

크리티컬 패스: Phase 1 → Phase 3 → Phase 4 (evaluator가 가장 복잡한 변경)
