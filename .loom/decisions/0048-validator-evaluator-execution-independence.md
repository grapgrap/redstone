# validator와 evaluator의 실행 독립성

## 맥락

기존 evaluator 컨셉에 "evaluator는 validation을 통과한 AST만 평가한다"라는 표현이 있어, validator → evaluator의 실행 순서 의존이 암시되었다. 실제로 둘은 서로 다른 시점에 독립적으로 실행된다.

## 결정

validator와 evaluator는 실행상 연관이 없는 독립적인 소비자이다.

- validator: AST + 스키마 + 레지스트리 → diagnostics
- evaluator: AST + context + 레지스트리 → Result

둘은 같은 AST와 같은 레지스트리를 소비하지만, 서로의 실행 결과에 의존하지 않는다. "validate 후 evaluate"는 사용 권장이지, 구조적 제약이 아니다.

### 제약 조건

- validator와 evaluator는 서로 다른 보조 입력을 받는다 (스키마 vs context)
- 서로 다른 출력을 산출한다 (diagnostics vs Result)

### 전제 조건

- 둘 다 레지스트리의 독립적 소비자이다
- AST는 둘 모두에게 입력으로 주어지는 공유 계약이다

## 대안

### 순차적 의존 유지

- 설명: evaluator가 validator의 통과를 전제조건으로 요구
- 트레이드오프: 실행 독립성을 제한하여, evaluator 단독 사용이 불가능해진다. 서버 측에서 validate 없이 evaluate만 하는 시나리오를 막는다

## 영향

- [[evaluator]] — "validation을 통과한 AST만 평가한다" 표현 수정
- [[validator]] — evaluator와의 관계 기술을 실행 의존이 아닌 병렬 소비자로 수정
