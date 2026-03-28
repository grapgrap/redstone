# Conversion

타입 간 변환을 정의하는 구조적 계약. trait과 동일한 패턴으로 (소스 타입, 타겟 타입) 쌍을 등록하며, 별도 레지스트리로 관리된다.

## 목적

타입 간 변환 가능 여부를 선언하고, evaluator와 validator가 형변환을 조회·검증할 수 있는 구조를 제공한다.

### 핵심 시나리오

- `{ type: "conversion", name: "toDate", operand: expr }`처럼 conversion 노드로 datetime → date 변환을 표현한다
- validator는 형변환 레지스트리에서 소스 타입을 확인하여 타입 오류를 정적으로 검출한다
- 새로운 형변환을 추가하려면 ConversionDefinition을 정의하고 레지스트리에 등록한다

## 동작 원리

### 역할

- ConversionDefinition은 Declaration(포팅 계약)과 Implementation(플랫폼 구현)으로 구성된다:
  - **Declaration**: `name`(선택적), `targetType` — JSON-직렬화 가능한 포팅 계약
  - **Implementation**: `convert` — 플랫폼별 변환 함수
- ConversionRegistry: (소스 타입, 타겟 타입) 쌍으로 등록·조회하는 저장소. 이름 기반 조회도 지원
- conversion 노드: AST에서 독립 노드 타입으로 표현된다 (`{ type: "conversion", name: "toDate", operand: expr }`). `operand`는 단일 표현식 필드이며, 형변환이 항상 인자 1개라는 제약이 AST 구조에 녹아 있다

### 핵심 동작

- 등록: `conversions.register(sourceType, definitions[])` — 소스 타입에 대한 변환 배열을 등록
- evaluator: conversion 노드를 만나면 형변환 레지스트리에서 이름으로 조회하여 실행한다
- validator: conversion 노드의 operand 타입이 소스 타입과 일치하는지 검증하고, 반환 타입을 추론한다

## 트레이드오프

- From(항상 성공하는 변환)을 지원한다. From의 "항상 성공"은 타입 수준 보장이다. 런타임에 malformed input(e.g., 유효하지 않은 datetime 문자열)에 대해서는 방어 코드가 존재한다
- 형변환과 값 변환은 다른 개념이다. 형변환은 타입이 바뀌고(datetime → date), 값 변환은 타입이 유지된다(타임존 변환). 값 변환은 함수의 영역이다

## 관련 컨셉

- [[trait]] - 동일한 구조적 계약 패턴을 연산자에 적용한다
- [[type-system]] - 소스 타입과 타겟 타입을 정의한다
- [[evaluator]] - 형변환 레지스트리를 주입받아 명시적 형변환을 실행한다
- [[validator]] - 형변환 레지스트리를 주입받아 형변환의 소스 타입과 반환 타입을 추론한다
