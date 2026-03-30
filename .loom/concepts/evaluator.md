# Evaluator

AST를 컨텍스트에 대해 평가하여 결과 값을 산출하는 실행기. 유효한 입력을 전제한다.

## 목적

JSON-직렬화된 표현식 트리를 실제로 실행하여 값을 만들어낸다.

### 핵심 시나리오

- AST와 컨텍스트 데이터를 입력하면, 표현식을 평가하여 결과를 반환한다
- registries를 통해 function 노드를 만나면 해당 구현을 실행한다
- 런타임 에러(0 나누기, 이종 통화 비교, 구현 예외) 발생 시 Result 타입으로 근본 원인을 반환한다

## 동작 원리

### 역할

- AST 순회: 노드 트리를 탐색한다
- identifier 해석: identifier 노드를 스코프 → 루트 컨텍스트 순서로 해석한다. 이름이 없으면 null을 반환한다
- 함수 실행: registries에서 구현을 찾아 실행한다
- 형변환 실행: conversion 노드를 만나면 형변환 registries에서 이름으로 조회하여 실행한다
- 스코프 관리: lambda의 params를 스코프에 바인딩하고, 렉시컬 스코프 체인을 유지한다

### 핵심 동작

- 리터럴 노드 → 자기 자신으로 평가
- identifier 노드 → 컨텍스트/스코프에서 이름 해석. 없으면 null 반환
- access 노드 → object를 평가한 뒤 property로 속성을 찾는다. 해당 속성이 없으면 null, null에 대한 속성 접근도 null (전파)
- index 노드 → object와 index를 각각 평가한 뒤, 배열 요소를 접근한다
- operator 노드 → (연산자, 타입 쌍)으로 레지스트리에서 구현을 조회하여 연산 수행. 논리 연산자(`and`, `or`)는 단축 평가하며, 피연산자는 boolean과 null만 허용한다
- function 노드 → registries에서 구현을 찾아 실행한다. 함수 구현이 비동기인 경우 투명하게 처리한다
- conversion 노드 → 형변환 registries에서 이름으로 조회하여 source를 변환한다
- lambda 노드 → 직접 평가되지 않는다. 함수가 lambda 인자를 받으면, params를 스코프에 바인딩하고 body를 평가한다

### 입력 전제

evaluator는 유효한 입력을 전제한다:

- AST가 typecheck를 통과했다 (구조적·타입적으로 올바르다)
- context가 validate를 통과했다 (schema를 준수한다)

이 전제가 충족되지 않은 입력에 대한 동작은 미정의이다. evaluator는 타입 불일치나 레지스트리 해소 실패를 감지하거나 리포팅하지 않는다.

### Failure의 범위

evaluator의 Failure는 런타임에서만 발견되는 에러로 한정된다:

- 0으로 나누기
- 이종 통화 비교/연산
- 함수 구현이 던지는 예외

타입 에러, 레지스트리 해소 실패는 Failure에 포함되지 않는다. 이것들은 typecheck와 validate가 사전에 보장한다.

## 트레이드오프

- eval()을 사용하지 않는다. 다국어 포팅을 위해 각 플랫폼이 evaluator를 독립 구현한다
- AST의 구조적·타입적 검증은 evaluator의 책임이 아니다. [[typechecker]]가 수행한다
- context의 schema 준수 여부는 evaluator의 책임이 아니다. [[validator]]가 수행한다
- "typecheck + validate 후 evaluate"는 사용 계약이다. 세 단계는 코드 수준에서 독립적이지만, evaluator는 앞선 두 단계의 통과를 전제한다
- 에러 전파 시 근본 원인만 전달한다. 에러 체인은 AST 구조의 중복 표현이므로 만들지 않는다

## 관련 컨셉

- [[ast]] - evaluator의 입력
- [[context]] - evaluator가 identifier를 해석하는 데이터 환경
- [[operator]] - (연산자, 타입 쌍)으로 레지스트리에서 구현을 조회하여 연산을 수행한다
- [[function]] - evaluator가 레지스트리를 통해 실행한다
- [[conversion]] - 형변환 레지스트리를 통해 명시적 형변환을 실행한다
- [[typechecker]] - AST를 검증하는 독립적인 소비자
- [[validator]] - context를 검증하는 독립적인 소비자
- [[registry]] - 동작의 Implementation을 조회한다
