// 그림의 보이는 부분 재기 Worker (C.886): 그림을 받아 풀고(디코드) 픽셀을 훑는 일을 화면 스레드 밖에서 한다 (artBox.ts). 셈은 artBoxCore 와 같다
import { footCenterOf, opaqueBoxOfPixels, type ArtBox } from './artBoxCore';

interface Req { url: string }
export interface ArtBoxReply { url: string; box: ArtBox | null; foot: number | null; ok: boolean }
const scope = self as unknown as { onmessage: ((e: MessageEvent<Req>) => void) | null; postMessage: (m: ArtBoxReply) => void };

scope.onmessage = (e) => {
  const { url } = e.data;
  void (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const bm = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      const c = new OffscreenCanvas(bm.width, bm.height);
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) throw new Error('2d');
      g.drawImage(bm, 0, 0);
      const d = g.getImageData(0, 0, bm.width, bm.height).data;
      const w = bm.width, h = bm.height;
      bm.close();
      scope.postMessage({ url, box: opaqueBoxOfPixels(d, w, h), foot: footCenterOf(d, w, h), ok: true });
    } catch {
      scope.postMessage({ url, box: null, foot: null, ok: false });
    }
  })();
};
