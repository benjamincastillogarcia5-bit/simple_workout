import { useEffect, useRef, useState } from 'react';

// Cada escritura avisa aquí, y las pantallas que leen con useQuery vuelven a consultar.
// Funciona igual en web y en nativo, también con SQL crudo como la búsqueda FTS5.
const listeners = new Set<() => void>();

export function notify() {
  for (const l of listeners) l();
}

export function useQuery<T>(fn: () => Promise<T>, deps: unknown[]): T | undefined {
  const [data, setData] = useState<T>();
  const run = useRef(0);

  useEffect(() => {
    let alive = true;
    const load = () => {
      const id = ++run.current;
      fn().then(
        (result) => {
          if (alive && id === run.current) setData(result);
        },
        (error) => console.error(error),
      );
    };
    load();
    listeners.add(load);
    return () => {
      alive = false;
      listeners.delete(load);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return data;
}
