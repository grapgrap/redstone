# Evaluator

AST를 컨텍스트에 대해 평가하여 결과 값을 산출하는 실행기.

## 목적

JSON-직렬화된 표현식 트리를 실제로 실행하여 값을 만들어낸다.

### 핵심 시나리오

- AST와 컨텍스트 데이터를 입력하면, 표현식을 평가하여 결과를 반환한다
- 함수 레지스트리를 주입받아, function 노드를 만나면 해당 구현을 실행한다
- 평가 실패 시 Result 타입으로 근본 원인(카테고리 + 위치 + 맥락)을 반환한다

## 동작 원리

### 역할

- AST 순회: 노드 트리를 탐색한다
- identifier 해석: identifier 노드를 스코프 → 루트 컨텍스트 순서로 해석한다. 이름이 없으면 null을 반환한다
- 함수 실행: 주입받은 함수 레지스트리에서 구현을 찾아 실행한다
- 형변환 실행: conversion 노드를 만나면 형변환 레지스트리에서 이름으로 조회하여 실행한다
- 스코프 관리: lambda의 params를 스코프에 바인딩하고, 렉시컬 스코프 체인을 유지한다

### 핵심 동작

- 리터럴 노드 → 자기 자신으로 평가
- identifier 노드 → 컨텍스트/스코프에서 이름 해석. 없으면 null 반환
- access 노드 → object를 평가한 뒤 property로 속성을 찾는다. 해당 속성이 없으면 null, null에 대한 속성 접근도 null (전파)
- index 노드 → object와 index를 각각 평가한 뒤, 배열 요소를 접근한다
- operator 노드 → (연산자, 타입 쌍)으로 레지스트리에서 구현을 조회하여 연산 수행. 논리 연산자(`and`, `or`)는 단축 평가하며, 피연산자는 boolean과 null만 허용한다
- function 노드 → 함수 레지스트리에서 구현을 찾아 실행한다. 함수 구현이 비동기인 경우 투명하게 처리한다
- conversion 노드 → 형변환 레지스트리에서 이름으로 조회하여 source를 변환한다
- lambda 노드 → 직접 평가되지 않는다. 함수가 lambda 인자를 받으면, params를 스코프에 바인딩하고 body를 평가한다

## 트레이드오프

- eval()을 사용하지 않는다. 다국어 포팅을 위해 각 플랫폼이 evaluator를 독립 구현한다
- AST의 구조적 검증은 evaluator의 책임이 아니다. validator가 별도로 수행한다. 둘은 실행상 독립적이며, "validate 후 evaluate"는 사용 권장이지 구조적 제약이 아니다
- 에러 전파 시 근본 원인만 전달한다. 에러 체인은 AST 구조의 중복 표현이므로 만들지 않는다

## 관련 컨셉

- [[ast]] - evaluator의 입력
- [[context]] - evaluator가 identifier를 해석하는 데이터 환경
- [[operator]] - (연산자, 타입 쌍)으로 레지스트리에서 구현을 조회하여 연산을 수행한다
- [[function]] - evaluator가 레지스트리를 통해 실행한다
- [[conversion]] - 형변환 레지스트리를 주입받아 명시적 형변환을 실행한다
- [[validator]] - 같은 AST와 레지스트리를 소비하는 독립적인 소비자. 실행 순서 의존 없음
- [[registry]] - 동작의 Declaration과 Implementation을 조회한다
