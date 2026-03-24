import type { Expression } from "./expression";

// ─── 컨테이너 표현식 ───────────────────────────
// 내부에 표현식 노드를 포함한다.
// 평가 시 각 표현식을 평가한 뒤 배열/객체로 조립한다.

export interface ArrayExpression {
  type: "array";
  items: Expression[];
}

export interface ObjectExpression {
  type: "object";
  properties: Record<string, Expression>;
}
