# Conversion을 독립 AST 노드 타입으로 분리

## 맥락

형변환은 AST에서 function 노드(`{ type: "function", name: "toDate", params: [...] }`)로 표현되었다. evaluator와 validator가 function 노드를 만나면 형변환 레지스트리를 우선 조회하고, 없으면 함수 레지스트리에서 조회하는 우선순위 로직이 존재했다. 이 구조에서 function 핸들러가 두 가지 책임을 갖고, 디스패처에서 노드 타입과 핸들러가 1:1 대응하지 않았다.

## 결정

conversion을 독립 AST 노드 타입으로 분리한다: `{ type: "conversion", name: "toDate", operand: expr }`.

- `operand`는 단일 표현식 필드이다. 형변환이 항상 인자 1개라는 제약이 AST 구조에 녹아 있다
- evaluator/validator에서 `"conversion"` 타입은 고유 핸들러에 대응하며, function과의 우선순위 로직이 제거된다

### 제약 조건

- `operand` 필드명은 고정 개수 하위 표현식에 명시적 필드를 사용하는 AST 관례를 따른다 (access.object, index.index와 동일 패턴)

### 전제 조건

- AST 생성자(빌더, 파서)가 형변환과 함수를 구분할 수 있다
- 형변환은 항상 인자 1개이다

## 대안

### function 노드 유지 + 우선순위 조회

- 설명: 기존 구조 유지. function 노드에서 conversion → function 순으로 조회
- 트레이드오프: 추가 구조 변경 없으나, 핸들러가 두 책임을 갖고 우선순위가 암묵적

## 영향

- [[ast]] — ConversionNode 추가 (`type: "conversion"`, `name`, `operand`)
- [[conversion]] — AST 표현이 function 노드에서 conversion 노드로 변경
- [[evaluator]] — function 분기에서 conversion 조회 제거, conversion 독립 디스패치
- [[validator]] — 구조 검증과 타입 추론에서 conversion 독립 처리
