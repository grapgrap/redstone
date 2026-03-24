import type { Expression } from "./expression";

// ─── 함수 호출 노드 ────────────────────────────

export interface FunctionNode {
  type: "function";
  name: string;
  arguments: Expression[];
}

// ─── 람다 노드 ─────────────────────────────────
// 함수 인자의 지연 평가를 위한 최소 형태.
// 독립적인 값으로 사용되지 않는다.

export interface LambdaNode {
  type: "lambda";
  params: string[];
  body: Expression;
}
