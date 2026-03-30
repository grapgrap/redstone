# Registry

시스템의 재료(타입, 동작)를 조직하여 소비자가 조회할 수 있게 하고, 포팅 시 시스템의 커버리지를 가시화하는 저장소.

## 목적

재료를 등록하고 조회하는 단일 메커니즘을 제공한다. validator와 evaluator가 동작을 찾을 때, 포터가 구현해야 할 동작 목록을 파악할 때 모두 레지스트리를 통한다.

### 핵심 시나리오

- 연산자 `+`를 (number, number) 쌍으로 등록하면, evaluator가 `+` 노드를 만났을 때 타입 쌍으로 구현을 조회하여 실행한다
- 레지스트리에 등록된 모든 동작의 Declaration을 직렬화하면, 다른 플랫폼이 구현해야 할 범위를 한눈에 파악한다

## 동작 원리

### 역할

- 등록: 재료(타입 정의, 동작 정의)를 받아 저장한다
- 조회: 소비자(validator, evaluator)가 이름이나 타입 조합으로 재료를 찾는다
- 가시화: 등록된 재료의 Declaration 목록을 제공하여 포팅 커버리지를 드러낸다

레지스트리는 Declaration(포팅 계약)과 Implementation(플랫폼 구현)을 함께 보관한다. validator는 Declaration을 읽고, evaluator는 Implementation을 실행한다.

### 세부 레지스트리

재료마다 조회 방식이 다르므로 레지스트리가 분리된다:

- **TypeRegistry**: 타입 이름으로 조회. 구조체 타입의 필드 선언을 제공한다
- **OperatorRegistry**: (연산자, 타입 조합)으로 조회. 동일 연산자의 여러 등록을 타입 쌍으로 디스패치한다
- **FunctionRegistry**: 함수 이름으로 조회. 이름 하나에 하나의 등록
- **ConversionRegistry**: (소스 타입, 타겟 타입) 또는 이름으로 조회

### 핵심 동작

- 동작 노드가 레지스트리를 참조한다. AST의 동작 노드는 (이름, 입력)을 가지며, 레지스트리에서 해당하는 선언과 구현을 조회한다
- validator는 레지스트리의 Declaration에서 returnType을 읽어 타입을 추론한다
- evaluator는 레지스트리의 Implementation을 실행하여 값을 산출한다

## 트레이드오프

- 4개 레지스트리를 하나로 통합하지 않는다. 조회 키의 형태가 다르기 때문이다 (이름, 타입 쌍, 소스-타겟 등)
- 레지스트리는 재료의 조직 방식이지, 재료 자체가 아니다. 타입과 동작의 정의는 각자의 컨셉이 소유한다

## 관련 컨셉

- [[type-system]] — TypeRegistry가 구조체 타입의 필드 선언을 보관한다
- [[operator]] — OperatorRegistry가 (연산자, 타입 쌍)으로 구현을 보관한다
- [[function]] — FunctionRegistry가 함수 시그니처와 구현을 보관한다
- [[conversion]] — ConversionRegistry가 (소스, 타겟) 쌍으로 변환을 보관한다
- [[typechecker]] — Declaration을 조회하여 타입을 추론한다
- [[evaluator]] — Implementation을 조회하여 값을 산출한다
