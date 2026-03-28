# Conversion을 독립 concept으로 분리

## 맥락

calibrate 감사에서 conversion이 코드에서 독립 디렉토리(src/conversion/)로 존재하나, concept 문서는 trait의 하위에만 기술되어 있는 괴리가 발견되었다. evaluator와 validator가 ConversionRegistry를 직접 주입받는 독립 의존성임에도 별도 concept이 없었다.

## 결정

conversion을 독립 concept으로 분리한다. trait concept에서 형변환 관련 내용을 제거하고, conversion concept에서 ConversionDefinition, ConversionRegistry, From 패턴, 이름 기반 조회를 기술한다.

### 제약 조건

- decision 0024(trait-based-type-conversion)의 "trait 기반" 설계 의도는 유지: conversion이 trait과 동일한 구조적 계약 패턴을 따른다는 점은 conversion concept에서 명시

### 전제 조건

- conversion이 evaluator/validator에 직접 주입되는 독립 의존성
- 코드에서 src/conversion/이 model, registry, builtins, index로 완전한 구조를 갖춤

## 대안

### trait concept 내에서 형변환 섹션 확장

- 설명: trait concept에 형변환 관련 내용을 더 상세히 기술
- 트레이드오프: trait concept이 비대해지고, 코드 구조(별도 디렉토리, 별도 레지스트리)와의 괴리가 유지됨

## 영향

- [[trait]] - 형변환 내용 제거, conversion 참조 추가
- [[evaluator]] - 관련 컨셉에서 형변환 참조를 [[conversion]]으로 변경
- [[validator]] - 관련 컨셉에서 형변환 참조를 [[conversion]]으로 변경
- [[index]] - concepts 목록에 conversion 추가, 관계도 갱신
