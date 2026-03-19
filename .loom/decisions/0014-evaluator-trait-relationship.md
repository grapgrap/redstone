# Evaluator는 trait을 직접 참조한다

## 맥락

calibrate 과정에서 evaluator concept과 index 다이어그램을 감사한 결과, evaluator → trait 관계가 누락되어 있었다. decision 0006(trait 도입) 이후 evaluator concept과 index 다이어그램이 갱신되지 않은 것이 원인이다.

## 결정

evaluator는 연산자를 평가할 때 피연산자 타입의 trait 구현 여부를 직접 확인한다. 이 관계를 evaluator concept의 관련 컨셉과 index 다이어그램에 명시한다.

### 전제 조건

- decision 0006에서 trait이 타입-연산자 관계의 중간 계층으로 확정되었다
- trait concept은 이미 evaluator를 참조하고 있었으나, 역방향 참조가 누락되어 있었다

## 영향

- [[evaluator]] - 관련 컨셉에 trait 추가
- [[index]] - 관계 다이어그램에 evaluator → trait 관계 추가
