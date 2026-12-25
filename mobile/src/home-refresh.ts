type Listener = () => void;

const listeners = new Set<Listener>();

export function onHomeRefresh(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function requestHomeRefresh() {
  listeners.forEach((listener) => listener());
}
