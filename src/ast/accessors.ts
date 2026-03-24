import type { Expression } from "./expression";

// ─── 이름 해석 ─────────────────────────────────

export interface IdentifierNode {
  type: "identifier";
  name: string;
}

// ─── 속성 접근 ─────────────────────────────────
// object(표현식)를 평가한 뒤 property(문자열)로 속성을 접근한다.
// context 탐색과 type 필드 접근을 동일하게 처리한다 (uniform access).

export interface AccessNode {
  type: "access";
  object: Expression;
  property: string;
}

// ─── 인덱스 접근 ───────────────────────────────
// object(표현식)를 평가한 뒤 index(표현식)로 배열 요소를 접근한다.

export interface IndexNode {
  type: "index";
  object: Expression;
  index: Expression;
}
