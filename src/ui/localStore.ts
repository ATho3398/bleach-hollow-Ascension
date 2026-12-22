// 기기 저장소 열기 (S9, C.936): 사이트 데이터를 막은 브라우저는 localStorage 를 읽는 것만으로 예외가 난다 — 빈 화면으로 멈추지 않게 메모리 저장소로 켜고 알린다
export function openLocalStore(get: () => Storage = () => localStorage): { store: Storage; blocked: boolean } {
  try {
    const store = get();
    if (store) {
      store.getItem('bha-probe');
      return { store, blocked: false };
    }
  } catch {
    /* 막혀 있다 */
  }
  return { store: memoryStorage(), blocked: true };
}

export function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}
