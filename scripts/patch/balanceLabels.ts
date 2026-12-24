// 밸런스 파일의 주석 → 편집기 칸 이름 (C.976, GDD 17-5): '경로 → 짧은 한국어 이름'. 주석 첫머리에서 이름만 자르고, 개발 기록·코드 이름이 섞이면 버린다.
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { pathOf } from '../../src/config/patch/core';

const DIR = 'src/config/balance';

/** 주석 글 → 이름. 못 쓰면 null */
export function labelOf(comment: string): string | null {
  let s = comment.replace(/^\/\*+|\*+\/$|^\/\/+/g, '').replace(/^[\s*─]+/, '').split('\n')[0]!;
  s = s.replace(/^(C\.\d+[a-z]?|GDD[^:]*)\s*:\s*/, '').replace(/^옛 .*/, '');
  s = s.split(/\s*[(:—=→,;"“]|\.\s|\s·\s|\s-\s|\.$/)[0]!.trim().replace(/\s*[─*]+$/, '');
  if (s.length < 2 || s.length > 26 || !/[가-힣]/.test(s)) return null;
  if (/[A-Za-z_]{3,}|C\.\d|`|\d장|옛|삭제|마스터|사용자|provisional|[{}[\]]/.test(s)) return null;
  return s;
}

export function balanceLabels(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of readdirSync(DIR).filter((x) => x.endsWith('.ts') && x !== 'types.ts')) {
    const text = readFileSync(`${DIR}/${f}`, 'utf8');
    const src = ts.createSourceFile(f, text, ts.ScriptTarget.Latest, true);
    const tree = `balance/${f.replace(/\.ts$/, '')}`;
    const unwrap = (e: ts.Expression): ts.Expression => (ts.isAsExpression(e) || ts.isParenthesizedExpression(e) || ts.isSatisfiesExpression(e) ? unwrap(e.expression) : e);
    const visit = (e: ts.Expression, segs: string[]): void => {
      const o = unwrap(e);
      if (!ts.isObjectLiteralExpression(o)) return;
      for (const p of o.properties) {
        if (!ts.isPropertyAssignment(p)) continue;
        const key = ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) || ts.isNumericLiteral(p.name) ? p.name.text : null;
        if (key === null) continue;
        const path = [...segs, key];
        // 위 주석만 (같은 줄 뒤 주석은 값을 바꾼 기록이라 이름이 아니다)
        const lead = ts.getLeadingCommentRanges(text, p.getFullStart()) ?? [];
        const own = lead.filter((r) => text.slice(p.getFullStart(), r.pos).includes('\n') || p.getFullStart() === r.pos);
        const name = own.reverse().map((r) => labelOf(text.slice(r.pos, r.end))).find((x) => x);
        if (name) out[pathOf(tree, path)] = name;
        visit(p.initializer, path);
      }
    };
    src.forEachChild((n) => {
      if (ts.isVariableStatement(n) && n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) for (const d of n.declarationList.declarations) if (d.initializer) visit(d.initializer, []);
    });
  }
  return out;
}
