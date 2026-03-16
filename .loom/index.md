# Redstone

TypeScript 기반의 런타임 표현식 라이브러리. JSON-직렬화 가능한 AST와 evaluator를 제공하며, 다국어 포팅을 전제한다.

## Concepts

### 핵심

- [[ast]] — JSON-직렬화 가능한 표현식 트리. 프로젝트의 중심 계약
- [[validator]] — AST의 구조적 정합성을 context 없이 검증하는 정적 분석기
- [[evaluator]] — AST를 컨텍스트에 대해 평가하는 실행기. Result 모델로 에러 반환

### 데이터

- [[type-system]] — primitive literal 8종 + container expression 2종
- [[context]] — 표현식이 평가되는 단일 객체 데이터 환경

### 표현식

- [[operator]] — 연산 기호, trait에 의해 그룹화, 신택스 슈거 포함
- [[function]] — 이름 기반 호출, 레지스트리 패턴으로 확장 가능
- [[trait]] — 타입과 연산자를 연결하는 행위 계약

## 관계

```
                          ast
                           │
                   ┌───────┴───────┐
                   ▼               ▼
               validator       evaluator ◀──주입── context
              (diagnostic)    (Result)
                   │               │
              ┌────┤        ┌──────┴──────┐
              │    │        ▼              ▼
              │    │    operator        function
              │    │        │              │
              │    │     trait          registry ◀── 공유 의존성
              │    │        │              │
              │    │    type-system         │
              │    │                        │
              │    └──────── 주입 ──────────┘
              │
              └──────── 검증 ──▶ operator
```

## Decisions

- [[0001-ast-centric-design]] — AST를 중심 계약으로, 텍스트 파서는 후속
- [[0002-native-date-currency-types]] — 날짜/통화를 네이티브 값 타입으로
- [[0003-operator-function-separation]] — 연산자와 함수를 분리
- [[0004-function-registry-pattern]] — 내장 함수를 레지스트리 패턴으로
- [[0005-single-object-context]] — 컨텍스트를 단일 객체로
- [[0006-trait-for-type-operator-relation]] — trait으로 타입-연산자 관계 정의
- [[0007-two-phase-error-handling]] — validation(diagnostic) + evaluation(Result) 2단계 에러 처리
- [[0008-no-timezone-free-date]] — 타임존 없는 순수 날짜를 도입하지 않는다
- [[0009-function-registry-as-shared-dependency]] — 함수 레지스트리를 독립적 공유 의존성으로
