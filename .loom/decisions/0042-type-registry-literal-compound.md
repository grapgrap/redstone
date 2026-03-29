# TypeRegistry가 리터럴/컴파운드 구분을 소유

## 맥락

`isScalarLiteral`이 8개 타입 이름을 열거하고, `deepEqual`이 타입 이름별로 비교 로직을 분기했다. 새 타입 추가 시 두 곳 모두 수정이 필요하여 타입 정의와 격리되지 않았다.

## 결정

TypeDefinition에 `compound` 플래그를 추가하고, TypeRegistry에 `isLiteral(name)` 메서드를 제공한다.

- `compound: true`인 타입(array, object)은 AST 리터럴로 나타나지 않는 컨테이너
- `compound`가 없거나 false인 타입은 리터럴 (AST에서 `{ type, value }` 형태로 직접 표현)
- `isScalarLiteral`은 타입 열거 대신 `types.isLiteral(expression.type)`에 위임
- `deepEqual`은 타입 이름별 분기 대신 값의 JS 형태(primitive/object/items/properties)로 비교

### 제약 조건

- `compound` 플래그는 TypeDefinition(porting contract)에 포함된다. 포터가 리터럴/컴파운드 구분을 알아야 하므로
- 새 타입 등록 시 `compound: true`를 명시하지 않으면 리터럴이 기본값

### 전제 조건

- 리터럴 타입은 `{ type, value? }` 형태를 따른다
- 컨테이너 타입은 `items`(array) 또는 `properties`(object) 형태를 따른다
- evalAccess의 구조체 필드 추출은 TypeDefinition의 fields 타입 정보를 사용한다

## 대안

### 구조적 노드 타입 배제 방식

- 설명: `isScalarLiteral`이 구조적 노드(identifier, operator 등)가 아니면 리터럴로 판단
- 트레이드오프: AST 구조적 노드가 "닫힌 집합"이라는 전제가 필요하지만, 이번 세션에서 conversion 노드를 추가하여 실증적으로 깨졌다. 새 구조적 노드를 목록에 추가하지 않으면 조용한 실패가 발생한다

## 영향

- [[type-system]] — TypeDefinition에 compound 플래그, TypeRegistry에 isLiteral 메서드
- [[evaluator]] — isScalarLiteral 호출 시 types 전달, evalAccess 필드 추출이 fieldType 기반
- [[validator]] — isScalarLiteral 호출 시 types 전달
