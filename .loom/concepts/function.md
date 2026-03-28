# Function

이름으로 호출되는 연산. 레지스트리 패턴을 통해 확장 가능하다.

## 목적

집계, 변환, 필터링 등 다양한 연산을 이름 기반으로 표현하고, 소비자가 필요에 따라 확장할 수 있는 구조를 제공한다.

### 핵심 시나리오

- `sum`, `filter` 같은 내장 함수를 AST에서 호출할 수 있다
- 함수가 lambda 인자를 받아 스코프를 도입할 수 있다 (예: `filter`의 두 번째 인자는 lambda이며, 순회 시 현재 항목을 lambda의 파라미터에 바인딩한다)

## 동작 원리

### 역할

- 내장 함수: 라이브러리가 레지스트리에 기본 등록하는 함수
- 레지스트리: 함수 이름, 구현, 시그니처를 매핑하는 저장소. validator와 evaluator 모두에 주입되는 독립적 공유 의존성이다

FunctionDefinition은 Declaration(포팅 계약)과 Implementation(플랫폼 구현)으로 구성된다:

**Declaration** (JSON-직렬화 가능한 포팅 계약):
- `name`: 함수 이름
- `signature`: 시그니처 (typeParameters, parameters, returns)

**Implementation** (플랫폼별 구현):
- `execute`: 인자를 받아 결과를 산출

### 시그니처

함수 시그니처는 타입 파라미터 기반 제네릭을 지원한다. 시그니처는 다음으로 구성된다:

- **typeParameters**: 타입 변수 목록 (없을 수 있음)
- **parameters**: 파라미터 타입 표현식 목록
- **returns**: 반환 타입 표현식

타입 표현식은 세 가지 종류이다:

- **타입 참조**: 이름 문자열. typeParameters에 있으면 타입 변수, 없으면 구체 타입
- **매개변수화된 타입**: 타입 생성자 + 내부 타입 표현식 (`array<T>`, `optional<T>`)
- **람다 타입**: 파라미터 타입 표현식 목록 + 반환 타입 표현식 (`(T) → boolean`)

세 종류는 재귀적이다.

시그니처 예시:

```
filter<T>   : (array<T>, (T) → boolean)    → array<T>
map<T, U>   : (array<T>, (T) → U)          → array<U>
sum         : (array<number>)               → number
coalesce<T> : (optional<T>, T)              → T
```

### 핵심 동작

- evaluator가 function 노드를 만나면 레지스트리에서 이름으로 구현을 찾아 실행한다
- validator는 레지스트리의 시그니처를 사용하여 함수 존재 여부, 인자 수, 인자 타입, 반환 타입을 정적 검증한다. 타입 변수는 인자를 좌에서 우로 처리하며 단방향으로 해소한다
- 함수는 lambda 인자를 통해 스코프를 도입한다. lambda의 params가 스코프에 바인딩되고, body가 해당 스코프에서 평가된다 (렉시컬 스코프). lambda params의 타입은 시그니처의 타입 변수 해소 결과에서 결정된다
- 플랫폼 간 내장 함수의 동일 동작은 공유 JSON 테스트 스위트로 보장한다

## 트레이드오프

- 함수의 파라미터 타입 제약은 trait이 아닌 시그니처에서 직접 명시한다. 연산자는 trait, 함수는 시그니처로 반환 타입을 제공한다
- 함수 구현은 동기 또는 비동기일 수 있다. AST는 이를 구분하지 않으며, evaluator가 투명하게 처리한다
- 시그니처는 JSON-직렬화 가능한 메타데이터이다. 각 플랫폼의 validator가 이 메타데이터를 읽어 동일한 타입 추론을 수행한다

## 관련 컨셉

- [[ast]] - 함수 호출은 AST의 노드 타입 중 하나이다
- [[operator]] - 함수와 대비되는 고정 연산 표현
- [[evaluator]] - 레지스트리를 주입받아 함수를 실행한다
- [[validator]] - 시그니처를 사용하여 함수 호출의 타입을 추론하고 검증한다
- [[context]] - 함수가 스코프를 도입할 때 컨텍스트 체인에 바인딩을 추가한다
