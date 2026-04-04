# TypeExpression 재설계 + 바인딩 버그 수정

decisions 0051, 0052 기반.

## 핵심 구조

TypeExpression을 5 variant(concrete, typeVar, arrayOf, optional, lambda)로 재설계하고,
typechecker의 제네릭 바인딩이 구조적 타입(arrayOf, optional) 내부로 재귀하도록 수정한다.

## Phase 0 — TypeDefinition 단순화 커밋

선행: 없음 (이미 완료된 uncommitted 변경)

- [ ] 0-1. `classification`, `compound`, `isLiteral` 제거 변경사항 커밋

## Phase 1 — TypeExpression 모델 재설계

선행: 없음

- [ ] 1-1. `src/type-system/type-expression.ts` 재작성: 5 variant + 헬퍼 + 가드
- [ ] 1-2. `src/type-system/index.ts`, `src/index.ts` — export 갱신

## Phase 2 — 소비자 전환

선행: Phase 1

- [ ] 2-1. `src/function/builtins.ts` — 모든 시그니처를 새 헬퍼로 전환
- [ ] 2-2. `src/typechecker/typechecker.ts` — `resolveTypeExpression`, `checkFunction`, `checkLambdaArg`의 kind → type 분기 전환
- [ ] 2-3. 빌드 + 기존 테스트 통과 확인

## Phase 3 — 바인딩 버그 수정

선행: Phase 2

- [ ] 3-1. `bindTypeVariables`를 재귀 가능하게 확장: arrayOf → 스키마에서 요소 타입 추출, optional → inner 재귀
- [ ] 3-2. `checkFunction`에서 `findSchemaFieldByExpr`로 요소 타입을 조회하여 바인딩에 전달
- [ ] 3-3. 바인딩 검증 테스트 추가: 람다 파라미터의 타입이 올바르게 추론되는지 확인

## 의존관계

```
Phase 0 (커밋)
    │
Phase 1 (모델) → Phase 2 (소비자 전환) → Phase 3 (바인딩 수정)
```

크리티컬 패스: Phase 1 → Phase 2 → Phase 3
