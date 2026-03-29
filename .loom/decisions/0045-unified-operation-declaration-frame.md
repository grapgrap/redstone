# 동작 선언의 통일 프레임

## 맥락

연산자, 함수, 형변환은 서로 다른 역할을 수행하지만, 모두 "타입과 상호작용하는 이름 있는 동작"이라는 공통 성격을 가진다. AST 노드 표현과 선언(Declaration)에서 일관성 있는 구조가 필요했다.

## 결정

모든 동작의 선언은 네 가지 요소의 프레임을 공유한다:

1. **이름**: 동작을 식별하는 이름
2. **입력**: 동작이 받는 타입 정보
3. **출력**: 동작이 반환하는 타입 (`returnType`으로 통일)
4. **다형성 표현**: 타입에 따라 동작이 달라지는 방식 (필요시)

프로퍼티 이름은 각 동작의 역할에 맞게 다르다:

| | 연산자 | 함수 | 형변환 |
|---|---|---|---|
| 이름 | operator | name | name |
| 입력 | operands | parameters | source |
| 출력 | returnType | returnType | returnType |

AST 노드는 이 중 (이름, 입력)을 가진다. (출력, 다형성 표현)은 선언에 있으며, 레지스트리를 통해 조회된다. AST 노드는 선언을 가리키는 참조이다.

### 제약 조건

- `returnType`은 세 동작 모두에서 소비자(validator/evaluator)가 동일한 질문("결과 타입이 무엇인가")을 하므로 통일
- 입력 프로퍼티 이름은 역할이 다르므로 역할에 맞는 이름 사용: operands(피연산자), parameters(매개변수), source(변환 대상)

### 전제 조건

- 형변환의 입력이 `operand`가 아닌 `source`인 이유: operand는 연산자의 어휘이며, 형변환의 입력은 "변환되는 값"이므로 source가 자연스럽다

## 대안

### 출력 프로퍼티 이름도 역할별로 다르게

- 설명: 연산자는 returnType, 함수는 returns, 형변환은 targetType
- 트레이드오프: 소비자 입장에서 같은 질문에 대한 답이 세 가지 이름으로 분산된다. 동작의 종류가 이미 컨텍스트를 제공하므로 targetType의 의미("변환의 도착지")가 이름에서 중복 표현된다

## 영향

- [[operator]] — 선언 구조: operator, operands, returnType
- [[function]] — 선언 구조: name, parameters, returnType
- [[conversion]] — 선언 구조: name, source, returnType. AST 노드 필드명 operand → source
