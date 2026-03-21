# type은 구조를 정의하고 schema는 type을 참조한다

## 맥락

컨셉 증명(10-extreme-mixed-types)에서 `order.total.code`처럼 currency 값의 내부 필드에 접근하는 패턴이 등장했다. 이 접근을 validator가 검증하려면 "currency에 code(string) 필드가 있다"를 어딘가에서 조회해야 한다. 현재 type-system은 타입 목록과 값 형태를 나열하지만, 타입의 내부 구조를 선언하는 메커니즘이 없다. 구조 선언의 위치로 schema와 type 정의 두 곳이 후보였다.

## 결정

### type과 schema의 경계

**type**은 "이것은 무엇인가"를 정의한다. 타입의 정체성과 구조를 가진다. 보편적이다 — currency는 어디서든 `{ amount: number, code: string }`이다.

**schema**는 "데이터가 어떻게 생겼는가"를 기술하는 행위다. type을 구성체로 사용하여 기술한다. schema는 type 없이 아무것도 기술할 수 없고, type은 schema 없이도 존재한다.

**context schema**는 schema의 구체적 적용이다. 특정 context의 데이터 형태를 type들을 조합하여 기술한다. 인스턴스별로 다르다.

방향은 schema → type 단방향 참조이다 (0026과 일관).

### type의 구조 선언

type은 자기 자신의 존재와 구조(필드)를 정의한다. 이것은 type-system의 등록 메커니즘으로 제공된다.

타입의 정의는 두 가지로 구성된다:

- **구조** (필드 목록과 각 필드의 타입): type 정의에 포함. 정의 시점에 확정된다 (닫힘)
- **행위** (연산 지원): trait으로 분리. 외부에서 부착 가능하다 (열림)

이것은 일반 프로그래밍 언어의 패턴과 동일하다. 구조는 struct/class 정의에 포함되고, 행위는 trait/interface로 분리된다.

### 모든 값은 type이다

내장 타입이든 커스텀 타입이든 동일한 등록 메커니즘으로 다룬다. 차이는 내부 구조의 유무뿐이다:

- 스칼라: string, number, boolean, null, datetime — 필드 없음
- 구조체: currency, date, time — 필드 있음
- 컨테이너: array, object — 별도 메커니즘 (index 노드, context schema)

### 제약 조건

- JSON 직렬화 가능해야 한다
- 커스텀 타입도 동일한 등록 메커니즘으로 다뤄야 한다 (0025의 확장성)

### 전제 조건

- trait으로 타입-연산자 관계를 정의한다 ([[0006-trait-for-type-operator-relation]])
- schema와 타입 레지스트리는 약한 결합이다 ([[0026-schema-type-registry-loose-coupling]])
- context schema는 Redstone 자체 형식이다 ([[0025-context-schema-own-format]])

## 대안

### schema에 type 구조를 포함

- 설명: context schema 안에 type의 내부 구조도 기술한다
- 트레이드오프: type 구조는 보편적(currency는 어디서든 동일)인데 context schema는 인스턴스별이다. currency를 쓰는 모든 context schema가 동일한 구조를 반복 선언해야 한다. type의 정의와 데이터의 형태 기술이 혼합된다

### 별도 concept으로 분화

- 설명: type 구조 선언을 type-system과 별도의 독립적 concept으로 분리한다
- 트레이드오프: 일반 프로그래밍 언어에서 type 구조 선언을 type system과 별도로 분리하는 사례가 없다. type의 구조는 type이 무엇인지의 일부이다

## 영향

- [[type-system]] — type 등록 메커니즘 추가. 존재 선언 + 구조 선언 (스칼라는 필드 없음, 구조체는 필드 목록)
- [[schema]] — schema의 정의를 명확히 한다. "데이터의 형태를 type을 사용하여 기술하는 행위". context schema는 schema의 구체적 적용
- [[validator]] — type 정의를 조회하여 구조체 타입의 필드 접근을 검증하는 경로 추가
