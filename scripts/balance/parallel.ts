// --parallel: 구간을 자식 프로세스로 나눠 돌리고 출력을 모은다

import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { CAMPAIGN_SECONDS, CAMPAIGN_USERS, ONLY, SECTIONS, check } from './args';

/** --parallel 이면 여기서 끝난다(process.exit). 아니면 아무것도 안 한다 */
export async function runParallel(): Promise<void> {
  if (process.argv.includes('--parallel')) {
    const parSections = ONLY ? SECTIONS.filter((s) => ONLY!.has(s.name)) : SECTIONS;
    const wArg = process.argv.find((a) => a.startsWith('--workers='));
    const cpus = typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length;
    const workers = Math.max(1, Math.min(SECTIONS.length, wArg ? Number(wArg.slice('--workers='.length)) || 1 : Math.min(4, cpus)));
    // 큰 구간부터 가장 덜 찬 워커에. 캠페인이 필요한 구간이 그 워커에 처음 들어갈 때 캠페인 시간을 더한다
    const bins = Array.from({ length: workers }, () => ({ names: [] as string[], seconds: 0 }));
    for (const s of [...parSections].sort((a, b) => b.seconds - a.seconds)) {
      const bin = bins.reduce((m, b) => (b.seconds < m.seconds ? b : m));
      const extra = CAMPAIGN_USERS.includes(s.name) && !bin.names.some((n) => CAMPAIGN_USERS.includes(n)) ? CAMPAIGN_SECONDS : 0;
      bin.names.push(s.name);
      bin.seconds += s.seconds + extra;
    }
    const jobs = bins.filter((b) => b.names.length > 0);
    const viteNode = path.resolve('node_modules/.bin/vite-node');
    const t0 = Date.now();
    console.log(`병렬 ${jobs.length}워커 (CPU ${cpus}): ${jobs.map((b, i) => `#${i + 1} ${b.names.join(',')} (~${b.seconds}초)`).join(' / ')}`);
    // 자식 stderr(구간 소요 시간·후반 보류 경고)는 바로 흘려보내 진행이 보이게 하고, 끝나면 워커별 stdout 뒤에 다시 모아 적는다
    const results = await Promise.all(jobs.map((b) => new Promise<{ code: number; out: string; err: string }>((resolve) => {
      const child = spawn(viteNode, ['scripts/balance.ts', '--', ...(check ? ['--check'] : []), `--only=${b.names.join(',')}`], { stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '';
      let err = '';
      child.stdout.on('data', (d: Buffer) => { out += d.toString(); });
      child.stderr.on('data', (d: Buffer) => { err += d.toString(); process.stderr.write(d); });
      child.on('error', (e) => resolve({ code: 1, out: `${out}\n워커 실행 실패: ${String(e)}`, err }));
      child.on('close', (code) => resolve({ code: code ?? 1, out, err }));
    })));
    const nl = (s: string) => (s.length === 0 || s.endsWith('\n') ? s : s + '\n');
    results.forEach((r, i) => {
      console.log(`\n======== 워커 #${i + 1}: ${jobs[i]!.names.join(', ')} (종료 코드 ${r.code}) ========`);
      process.stdout.write(nl(r.out));
      if (r.err.trim().length > 0) process.stdout.write(`-- 워커 #${i + 1} stderr --\n${nl(r.err)}`);
    });
    const failed = results.map((r, i) => (r.code === 0 ? null : i + 1)).filter((x): x is number => x !== null);
    console.log(`\n병렬 전체 ${((Date.now() - t0) / 1000).toFixed(0)}초 · ${failed.length === 0 ? '회귀 가드 통과 (전 워커)' : `회귀 가드 실패: 워커 #${failed.join(', #')} (위 출력 참조)`}`);
    process.exit(failed.length === 0 ? 0 : 1);
  }
}
