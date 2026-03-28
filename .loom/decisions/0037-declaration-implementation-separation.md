# Definition의 Declaration/Implementation 분리

## 맥락

Redstone은 다국어 포팅을 전제한다. 서버는 자신의 언어로 Redstone을 재구현하며, 이때 trait 매핑, 함수 시그니처, 형변환 매핑이 동일해야 한다. 현재 세 Definition 타입(OperatorDefinition, FunctionDefinition, ConversionDefinition) 모두 포팅 계약(선언)과 플랫폼 구현(실행 함수)이 하나의 객체에 합쳐져 있어, 포터가 계약을 읽기 위해 구현 코드를 파싱해야 한다.

## 결정

모든 Definition 타입을 Declaration(선언)과 Implementation(구현)으로 분리한다.

- OperatorDeclaration: `name, operators, operands, returnType`
- FunctionDeclaration: `name, signature`
- ConversionDeclaration: `name, targetType`

Declaration은 JSON-직렬화 가능한 순수 데이터이다. Definition은 Declaration을 확장하여 실행 함수(`execute`, `convert`)를 추가한 것이다.

### 제약 조건

- Declaration은 함수를 포함하지 않는다. `JSON.stringify` 가능해야 한다
- Definition은 Declaration을 확장(extends)한다. 기존 API 소비자의 사용법은 변하지 않는다

### 전제 조건

- TypeExpression이 이미 JSON-직렬화 가능한 순수 데이터 구조이다
- FunctionSignature가 이미 JSON-직렬화 가능하다

## 대안

### 선언적 JSON 파일로 계약 외부화

- 설명: 계약을 JSON 파일로 추출하여 코드 외부에 두고, 각 플랫폼이 이 JSON을 로드하여 사용
- 트레이드오프: 즉각적 가시성은 높으나, 코드와 JSON의 동기화 관리가 필요. Declaration 분리 후 additive하게 추가 가능하므로 보류

## 영향

- [[trait]] — OperatorDefinition이 OperatorDeclaration + execute로 분리
- [[function]] — FunctionDefinition이 FunctionDeclaration + execute로 분리
- [[conversion]] — ConversionDefinition이 ConversionDeclaration + convert로 분리
- 각 레지스트리의 등록/조회 API는 기존 Definition 타입을 유지하므로 외부 변경 없음
