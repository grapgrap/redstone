# Trait concept를 설계 패턴으로 재기술

## 맥락

calibrate 감사에서 trait concept과 코드 사이의 구조적 괴리가 발견되었다. trait concept는 "타입과 연산자, 타입과 형변환을 연결하는 중간 계층"으로 기술되어 있었으나, 코드에서는:

- `src/trait/` 디렉토리가 없고 Trait 인터페이스도 없음
- OperatorDefinition.name이 trait 이름 역할을 암묵적으로 수행
- 연산자와 형변환이 별도 레지스트리로 완전 분리됨

## 결정

trait concept를 수정하여 "코드에서 독립 entity가 아닌 설계 패턴으로 존재함"을 명확히 한다. 형변환 관련 내용은 신규 conversion concept로 이동한다.

### 제약 조건

- 기존 decisions(0006, 0014, 0018)의 설계 의도는 여전히 유효: trait 패턴이 타입과 연산자를 연결하는 것은 변함없음

### 전제 조건

- Rust의 trait을 JS에서 구현할 때, 형식적 Trait 인터페이스보다 Definition + Registry 패턴이 실용적
- 형변환이 독립 레지스트리로 분리된 현재 구조가 Draw Clear Boundaries 원칙에 부합

## 대안

### Trait 인터페이스를 코드에 도입

- 설명: src/trait/에 Trait 인터페이스를 만들어 OperatorDefinition과 ConversionDefinition을 통합
- 트레이드오프: 추가 추상화 계층이 현재 코드의 단순함을 훼손. 실질적 이득 없음

## 영향

- [[trait]] - 설계 패턴으로 재기술, 형변환 내용 제거
- [[conversion]] - 형변환 관련 내용을 수용하는 신규 concept
