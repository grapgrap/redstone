# Registries 파사드로 레지스트리 번들링

## 맥락

evaluator, validator, registerBuiltins 모두 동일한 4개 레지스트리(types, operators, functions, conversions)를 개별 파라미터로 받고 있었다. 재귀 호출마다 6개 인자를 반복 전달하여 코드 가독성이 저하되었고, 이 중 4개는 평가 내내 불변이다.

## 결정

4개 레지스트리를 `Registries` 인터페이스로 묶고, `createRegistries()` 팩토리를 제공한다. evaluator와 validator는 Registries를 받아 내부에서 클로저로 캡처하여, 재귀 호출을 `(expression, context)` 2개 파라미터로 줄인다.

### 제약 조건

- Registries는 순수 인터페이스(데이터 번들)이다. 로직을 포함하지 않는다
- 개별 레지스트리에 직접 접근 가능하다 (`registries.types`, `registries.operators` 등)
- createRegistries()는 빈 레지스트리를 생성한다. builtins 등록은 별도 호출이다

### 전제 조건

- 4개 레지스트리가 항상 함께 이동하는 접근 패턴이 확립되어 있다

## 대안

### 클로저만 사용 (파사드 없이)

- 설명: 공개 API는 기존 6-param을 유지하고, 내부적으로만 클로저 캡처
- 트레이드오프: 내부 가독성은 개선되나 공개 API의 파라미터 수는 그대로. 호출 측 코드가 여전히 장황

### 클래스 기반 Evaluator

- 설명: `new Evaluator(registries)` 후 `evaluator.evaluate(expr, ctx)` 호출
- 트레이드오프: OOP 스타일로 상태 캡슐화. 프로젝트의 화살표 함수 기본 원칙과 불일치

## 영향

- [[evaluator]] — `evaluate(expression, context, registries)` 3-param API
- [[validator]] — `validate(expression, schema, registries)`, `infer(expression, schema, registries, diagnostics)`
- registerBuiltins — `registerBuiltins(registries)` 1-param API
- 공개 API(src/index.ts)에서 `Registries`, `createRegistries` export
