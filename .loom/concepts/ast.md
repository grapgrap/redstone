# AST

JSON-직렬화 가능한 표현식 트리. Redstone의 중심 계약이며, 모든 플랫폼이 이 구조를 공유한다.

## 목적

플랫폼과 언어에 독립적인 표현식 교환 포맷을 제공한다.

### 핵심 시나리오

- TypeScript에서 작성한 표현식을 JSON으로 직렬화하면, Kotlin 등 다른 플랫폼에서 동일하게 평가할 수 있다
- 텍스트 문법, 빌더 등 다양한 프론트엔드가 AST를 생성할 수 있다

## 동작 원리

### 역할

- 노드(Node): 표현식의 최소 단위. 모든 노드는 `type`을 가진다
- identifier 노드: 컨텍스트/스코프에서 이름을 해석하는 노드. access 노드와 조합하여 reference를 구성한다
- access 노드: 대상의 속성을 읽는다. `object`(표현식)와 `property`(문자열)로 구성. context 객체의 속성 탐색과 type 내부 필드 접근을 동일하게 처리한다 (uniform access)
- index 노드: 배열의 인덱스에 접근한다. `object`(표현식)와 `index`(표현식)로 구성

### 핵심 동작

- 직렬화: AST를 JSON으로 변환한다
- 역직렬화: JSON을 AST로 복원한다

## 트레이드오프

- 텍스트 문법은 AST의 범위가 아니다
- AST는 실행 방법을 알지 못한다. 평가는 [[evaluator]]의 책임이다
- 컨텍스트 데이터 참조(reference)는 별도 노드 타입이 아니라, identifier 노드 + access 노드의 조합으로 표현된다
- conversion 노드: 형변환을 표현한다. `name`(변환 이름)과 `operand`(단일 표현식)로 구성. 항상 인자 1개라는 제약이 AST 구조에 녹아 있다
- lambda 노드는 함수 인자의 지연 평가를 위한 최소 형태이다. 파라미터 이름 목록과 본문 표현식으로 구성되며, 독립적인 값으로 사용되지 않는다

## 관련 컨셉

- [[validator]] - AST의 구조적 정합성을 검증한다
- [[evaluator]] - AST를 입력받아 평가한다
- [[type-system]] - AST 노드가 표현할 수 있는 값의 종류를 정의한다
- [[context]] - identifier 노드가 해석되는 데이터 환경
