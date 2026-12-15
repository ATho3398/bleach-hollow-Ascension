// 진화체 고유 블록 전체 검수 표 (C.874): npx vite-node scripts/form-block-audit.ts [-- --problems]
import { auditAllFormBlocks, formBlockAuditTable } from './lib/formBlockAudit';

const rows = auditAllFormBlocks();
const bad = rows.filter((r) => r.problems.length > 0);
console.log(formBlockAuditTable(process.argv.includes('--problems') ? bad : rows));
console.log(`\n진화체 × 종족 ${rows.length}칸 · 메인 블록 있음 ${rows.filter((r) => r.main).length} · 문제 ${bad.length}`);
if (bad.length > 0) process.exitCode = 1;
