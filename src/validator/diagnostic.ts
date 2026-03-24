import type { Expression } from "../ast";

// ─── Diagnostic ────────────────────────────────
// 개별 문제를 카테고리 + 위치 + 맥락으로 표현한다.
// 첫 에러에서 멈추지 않고 모든 문제를 수집한다.

export interface Diagnostic {
  category: string;
  message: string;
  node: Expression;
}
