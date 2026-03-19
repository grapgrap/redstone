# ~~0으로 나누기는 Infinity를 반환한다~~ → 폐기됨

이 결정은 [[0022-division-by-zero-is-error]]에 의해 대체되었다.

폐기 사유: JSON은 Infinity와 NaN을 표현할 수 없다. AST의 핵심 약속(JSON-직렬화 가능)과 충돌한다.
