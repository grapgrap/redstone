# validator를 typechecker로 개명, 새로운 validator 도입

## 맥락

3단계 에러 처리 도입(0049)으로 AST 정적 분석과 context 데이터 검증이 별도 단계로 분리되었다. 기존 validator는 AST의 구조와 타입을 정적 분석하는 역할이므로, "type checker"가 더 정확한 이름이다. "validator"는 런타임 데이터 검증에 더 자연스럽다.

## 결정

- 기존 **validator** concept → **typechecker**로 개명. AST 정적 분석기
- 새로운 **validator** concept 도입. context-schema 정합성 검증기. 별도 관심사로 독립

typechecker에서 schema를 필수화한다. schema 없이는 identifier 해석이 불가능하므로, 불완전한 검증을 허용하지 않는다.

### 제약 조건

- typechecker는 registries + schema를 소비하여 AST를 검증한다
- validator는 schema만 소비하여 context를 검증한다 (registries 불필요)
- 두 소비자는 독립적이다

### 전제 조건

- schema는 typechecker와 validator 모두에게 필수 입력이다
- context의 Value는 자체적으로 type 필드를 가지므로, validator가 TypeRegistry 없이 스키마 대조가 가능하다

## 대안

### 이름 유지 (validator + contextValidator)

- 설명: 기존 validator 이름을 유지하고, context 검증을 contextValidator로
- 트레이드오프: "validator"가 AST 정적 분석을 지칭하는 것이 직관적이지 않다. context 검증이 부차적 관심사처럼 보인다

## 영향

- [[typechecker]] — 기존 validator concept에서 개명. schema 필수화
- [[validator]] — 새 concept: context-schema 정합성 검증, 별도 관심사
- [[evaluator]] — 관련 컨셉의 참조 갱신
- index.md — 소비자 분류 갱신
