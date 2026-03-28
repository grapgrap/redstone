# 형변환은 trait 기반 구조적 계약으로 정의한다

## 맥락

형변환을 단순 함수(toNumber, toString 등)로 처리할지, trait처럼 구조적 계약으로 정의할지 결정해야 했다. 연산자가 trait으로 "어떤 타입 쌍이 어떤 연산을 지원하는가"를 정의하듯, 형변환도 "어떤 타입이 어떤 타입으로 변환 가능한가"를 체계적으로 선언할 필요가 있었다.

## 결정

형변환을 trait 기반 구조적 계약으로 정의한다. 항상 성공하는 변환(From)만 우선 지원하고, 실패하는 변환(TryFrom)은 보류한다. 정보 손실 변환(lossy)은 허용한다.

- From: (소스 타입, 타겟 타입) 쌍에 대해 "이 변환이 가능하고, 항상 성공한다"를 선언하는 계약
- 정보 손실(예: datetime → date에서 시간 정보 손실)은 형변환의 본질이다. "값은 연산에 충분한 정보를 포함해야 한다"는 원칙은 동일 타입 내의 이야기이며, 타입 간 변환에는 적용되지 않는다
- 실패하는 변환(TryFrom)은 보류한다. string → number 같은 파싱도 실패하는 형변환의 범주이며, TryFrom 도입 시점에 함께 다룬다. TryFrom 추가는 기존 From에 영향을 주지 않는 additive change이다

### 제약 조건

- 연산자 trait이 (좌항, 우항) 타입 쌍으로 유효성을 정의하므로, 형변환도 동일한 구조로 (소스, 타겟) 타입 쌍을 정의할 수 있다

### 전제 조건

- trait으로 타입-연산자 관계를 정의한다 ([[0006-trait-for-type-operator-relation]])
- trait을 상대 타입으로 매개변수화한다 ([[0018-parameterized-trait-for-type-pairs]])
- 암묵적 형변환은 도입하지 않는다 ([[0019-explicit-coercion-only]])
- context가 스키마(형태 정보)를 가진다 ([[0025-context-schema-own-format]], [[0026-schema-type-registry-loose-coupling]]) — validator가 소스 타입을 추론하여 변환 유효성을 정적 검증할 수 있다

## 대안

### 함수 기반 (toNumber, toString 등)

- 설명: 형변환을 개별 내장 함수로 제공한다. 타겟 타입이 함수 이름에 인코딩된다
- 트레이드오프: 타입 시스템 수준의 변환 관계를 표현할 수 없고, 새 타입 추가 시 함수를 수동 등록해야 한다. validator가 변환 유효성을 체계적으로 검증하기 어렵다

### TryFrom만으로 통일

- 설명: 모든 변환을 실패 가능으로 간주한다. 항상 성공하는 변환은 에러를 반환하지 않으면 된다
- 트레이드오프: context 스키마로 validator가 타입 추론이 가능하므로, "이 변환은 절대 실패하지 않는다"는 정보를 활용할 수 있다. From과 TryFrom을 구분하는 편이 validator의 검증이 명확해진다

### From + TryFrom 동시 도입

- 설명: 항상 성공하는 변환과 실패 가능한 변환을 처음부터 모두 지원한다
- 트레이드오프: TryFrom의 실패 모델(null 반환 vs evaluation error)이 아직 결정되지 않았다. 실제 필요 시점에 추가해도 기존 체계에 영향 없다

## 영향

- [[trait]] - 형변환 trait이 기존 연산자 trait과 동일한 체계에 편입된다
- [[type-system]] - 타입 간 변환 관계가 구조적으로 선언된다. 정보 손실 변환을 허용한다
- [[function]] - 형변환은 단순 함수가 아닌 trait 계약이다
- [[validator]] - context 스키마와 함께 변환 유효성을 정적 검증한다

## 후기 (2026-03-28)

datetime → date (toDate), datetime → time (toTime) 형변환을 구현하면서, "항상 성공(From)"의 전제가 드러났다. 유효한 ISO-8601 datetime이면 From이 성립하지만, 시스템이 datetime validity를 입력 시점에 강제하지 않으므로 malformed datetime에서 실패할 수 있다. 현재 구현은 failure를 반환하여 TryFrom처럼 동작한다. "From의 '항상 성공'은 유효한 값 전제"라는 해석으로 운용하되, TryFrom 도입 시 이 경계를 재검토해야 한다.
