# 속성 접근과 인덱스 접근은 연산자가 아닌 별도 노드 타입이다

## 맥락

`.`(속성 접근)과 `[]`(인덱스 접근)이 operator 범주에 포함되어 있었다. 컨셉 증명 예시(examples/)를 작성하며, `.` 연산자의 우항이 "평가할 표현식"이 아니라 "정적 속성 이름(문자열)"이라는 구조적 불일치가 드러났다. operator concept은 "피연산자는 표현식 노드"라고 선언하는데, `.`는 이 계약을 위반한다.

## 결정

`.`와 `[]`를 operator에서 분리하여 각각 별도 AST 노드 타입으로 정의한다.

**access 노드** — 속성 접근 (기존 `.`)

```json
{
  "type": "access",
  "object": { "type": "identifier", "name": "user" },
  "property": "name"
}
```

- `object`: 표현식 노드 (평가됨)
- `property`: 문자열 (평가되지 않음, 정적 속성 이름)

**index 노드** — 배열 인덱스 접근 (기존 `[]`)

```json
{
  "type": "index",
  "object": { "type": "identifier", "name": "orders" },
  "index": { "type": "number", "value": 0 }
}
```

- `object`: 표현식 노드 (평가됨)
- `index`: 표현식 노드 (평가됨, 인덱스 전용 — 동적 속성 접근 아님)

### 제약 조건

- 다국어 포팅을 전제한다. `type` 필드 하나로 노드를 구분할 수 있어야 포팅 시 sealed class 등으로 1:1 매핑이 자연스럽다
- 주요 언어(JavaScript ESTree, Python ast, Rust syn, Go go/ast)가 모두 접근 노드를 연산자와 분리한다

### 전제 조건

- `[]`는 배열 인덱스 접근 전용이다 ([[0023-bracket-operator-array-index-only]])
- 연산자는 trait에 의해 그룹화된다 ([[0006-trait-for-type-operator-relation]]). 접근 노드는 trait 기반이 아니므로 분리가 자연스럽다

## 대안

### JavaScript식 통합 (access 하나에 computed 플래그)

- 설명: `.`와 `[]`를 하나의 `access` 노드로 통합하고, `computed` 플래그로 구분
- 트레이드오프: 속성 접근과 인덱스 접근은 역할이 이미 많이 다르다. 필드 존재 여부를 런타임에 확인해야 하며, `type`만으로 노드를 구분할 수 없다

### operator 구조 내 예외 (right를 문자열로)

- 설명: `.`를 operator로 유지하되, `right`를 문자열로 허용
- 트레이드오프: 같은 필드명(`right`)이 operator 종류에 따라 표현식 노드일 때도, 문자열일 때도 있다. 직렬화/역직렬화에서 타입 분기가 필요하고, 다국어 포팅 시 불편하다

## 영향

- [[ast]] — access, index 노드 타입이 추가된다. operator와 별도의 노드 범주이다
- [[operator]] — `.`와 `[]`가 operator 범주에서 제거된다. operator는 trait 기반 연산만 포함한다
- [[evaluator]] — access 노드는 object를 평가한 뒤 property로 속성을 찾는다. index 노드는 object와 index를 각각 평가한다
- [[validator]] — access 노드의 property가 schema에 존재하는지 검증한다. index 노드의 index가 정수 표현식인지 검증한다
- [[context]] — "속성 접근 연산자"라는 표현이 "access 노드"로 변경된다
