# Schema

타입이라는 어휘로 특정 데이터 환경의 형태를 기술하는 기술서. 타입은 존재를 선언하고, 스키마는 그 존재를 가지고 형태를 기술한다.

## 목적

데이터가 어떻게 생겼는가를 기술한다. **context schema**는 schema의 구체적 적용으로, 표현식 작성자와 validator에게 "context에 어떤 이름이 어떤 타입으로 존재하는가"를 알려준다.

### 핵심 시나리오

- context schema에 `user.age`가 number로 선언되면, validator는 `user.age + 1`이 유효함을 정적으로 확인한다
- context schema에 `status`가 enum(`"active"`, `"inactive"`)으로 선언되면, `status == "actve"` 같은 오타를 잡을 수 있다
- 호스트가 커스텀 타입 `address`를 context schema에 선언하고, 동작 등록은 별도로 수행한다

## 동작 원리

### 역할

- 형태 기술: 필드 이름, 타입, 중첩 구조, optional 여부, 배열 요소 타입, enum
- 타입 참조: 스키마는 타입 이름을 사용하여 기술한다. 타입의 구조(필드)와 행위(동작 지원)는 정의하지 않는다
- context schema: 스키마를 특정 context에 적용한 것. 인스턴스별로 다르다

타입이 "number가 있다", "array라는 구조가 있다"를 선언하면, 스키마는 "price는 currency다", "orders는 object의 array다"처럼 그 어휘를 조합하여 구체적 형태를 기술한다.

### 핵심 동작

- JSON 직렬화 가능한 Redstone 자체 형식이다
- Redstone의 일급 타입(date, currency 등)을 일급으로 표현한다
- 커스텀 타입에 열려 있다: Redstone 수준의 새 일급 타입과 호스트 수준의 도메인 타입 모두 수용한다
- 타입과 약한 결합이다. 스키마가 참조하는 타입의 정의가 없어도 스키마 자체는 유효하다

## 트레이드오프

- JSON Schema를 차용하지 않고 자체 형식을 선택했다. Redstone의 일급 타입을 일급으로 표현하기 위함이며, JSON Schema 호환 레이어는 별도 관심사이다
- general union은 보류하고 enum(리터럴 유니언)만 지원한다. 타입 분기의 복잡성을 피하면서 실용적 필요를 충족한다
- 스키마는 타입을 참조하되 정의하지 않는다. 타입의 존재와 구조는 [[type-system]]이 선언한다. 스키마 → 타입 단방향 참조

## 관련 컨셉

- [[context]] - context schema가 형태를 기술하는 대상
- [[typechecker]] - context schema를 입력으로 받아 타입 추론을 수행한다
- [[validator]] - context 데이터가 schema를 준수하는지 검증한다
- [[type-system]] - 스키마는 타입이라는 어휘로 형태를 기술한다. 타입은 스키마 없이도 존재한다
