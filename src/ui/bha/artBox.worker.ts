// 그림의 보이는 부분 재기 Worker (C.886): 그림을 받아 풀고(디코드) 픽셀을 훑는 일을 화면 스레드 밖에서 한다 (artBox.ts). 셈은 artBoxCore 와 같다
// C.981: 받은 파일이 이 빌드의 그림인지 내용 표지로 확인한다 — 업데이트 직후엔 옛 서비스 워커·HTTP 캐시가 같은 이름의 옛 그림을 줄 수 있다
import { checkArtBytes, footCenterOf, opaqueBoxOfPixels, type ArtMeasure } from './artBoxCore';

export interface ArtBoxAsk { url: string; sha1: string | null }
/** same = 내용 확인 결과(checkArtBytes), m = 잰 것(못 재면 null) */
export interface ArtBoxReply { url: string; same: boolean | null; m: ArtMeasure | null }
const scope = self as unknown as { onmessage: ((e: MessageEvent<ArtBoxAsk>) => void) | null; postMessage: (m: ArtBoxReply) => void };

scope.onmessage = (e) => {
  const { url, sha1 } = e.data;
  void (async () => {
    let same: boolean | null = false;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      same = await checkArtBytes(await blob.arrayBuffer(), sha1);
      if (same === false) throw new Error('다른 그림');
      const bm = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      const c = new OffscreenCanvas(bm.width, bm.height);
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) throw new Error('2d');
      g.drawImage(bm, 0, 0);
      const w = bm.width, h = bm.height;
      const d = g.getImageData(0, 0, w, h).data;
      bm.close();
      scope.postMessage({ url, same, m: { w, h, box: opaqueBoxOfPixels(d, w, h), foot: footCenterOf(d, w, h) } });
    } catch {
      scope.postMessage({ url, same, m: null });
    }
  })();
};
