// 꺾임 1번 직각 연결선 (C.660 GDD 9-1·12-3, 사용자 2026-12-05 "이어주는 선들이 각도 있는게 별로야. 직각 선으로 표시해. 무조건 꺾임 1번 있는 선으로. 붕옥도 마찬가지."):
// 칸 → 대상까지 가로·세로 두 토막(ㄱ/ㄴ). 무기 탭·붕옥 화면이 같이 쓴다. 좌표 = 그림 칸의 0~100(viewBox), 선 모양(점선·색)은 부르는 쪽 클래스(토큰).
const SVG = 'http://www.w3.org/2000/svg';

/** 꺾임 1번 경로: first 'h' = 가로 먼저(모서리 = x2,y1) · 'v' = 세로 먼저(모서리 = x1,y2) */
export function elbowPathD(x1: number, y1: number, x2: number, y2: number, first: 'h' | 'v'): string {
  const f = (n: number) => Number(n.toFixed(2));
  const [cx, cy] = first === 'h' ? [x2, y1] : [x1, y2];
  return `M${f(x1)} ${f(y1)} L${f(cx)} ${f(cy)} L${f(x2)} ${f(y2)}`;
}

/** 꺾임 1번 선 하나 (svg path, 채움 없음, 굵기는 화면 크기와 무관) */
export function elbowLine(cls: string, x1: number, y1: number, x2: number, y2: number, first: 'h' | 'v'): SVGPathElement {
  const p = document.createElementNS(SVG, 'path');
  p.setAttribute('class', cls);
  p.setAttribute('d', elbowPathD(x1, y1, x2, y2, first));
  p.setAttribute('fill', 'none');
  p.setAttribute('vector-effect', 'non-scaling-stroke');
  return p;
}
