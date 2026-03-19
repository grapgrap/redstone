# 논리 연산은 boolean과 null만 허용한다

## 맥락

논리 연산자(`and`, `or`, `not`)는 단축 평가한다(decision 0011). 단축 평가의 전제로, 피연산자가 truthy인지 falsy인지를 판정하는 기준이 필요했다.

## 결정

논리 연산자의 피연산자는 boolean과 null만 허용한다. 그 외 타입은 에러(Result failure)를 반환한다.

- `true` → truthy
- `false` → falsy
- `null` → falsy
- 그 외 타입 → 에러

### 제약 조건

- 형변환을 범위 밖으로 결정했으므로, 다른 타입을 암묵적으로 boolean으로 변환하는 경로가 없다

### 전제 조건

- 논리 연산자가 단축 평가한다 ([[0011-short-circuit-evaluation]])
- 형변환은 범위 밖이다

## 대안

### Strict boolean only

- 설명: boolean만 허용하고, null도 에러로 처리
- 트레이드오프: 실제 사용에서 표현식이 null로 평가될 수 있는 상황(identifier 해석 실패 등)이 빈번하며, 논리 연산 전에 항상 null 체크를 강제하면 표현식이 지나치게 장황해진다

### Broad truthy/falsy (JavaScript/Python 스타일)

- 설명: 모든 타입에 truthy/falsy를 정의 (0, "" 등을 falsy로)
- 트레이드오프: trait 기반 다형성과 충돌한다. 모든 타입에 암묵적 boolean 해석을 부여하면, trait 바깥의 별도 규칙 계층이 생기고 예측 가능성이 떨어진다

## 영향

- [[operator]] - 논리 연산자의 피연산자 타입 제약이 명시된다
- [[evaluator]] - 논리 연산 시 피연산자가 boolean 또는 null인지 확인하고, 아니면 에러를 반환한다
- [[trait]] - 논리 trait은 boolean이 구현하며, null은 falsy로 판정되는 특수 케이스이다
