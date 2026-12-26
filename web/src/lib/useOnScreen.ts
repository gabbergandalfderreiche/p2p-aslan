import { useEffect, useState, type RefObject } from "react";

/** False while the element is scrolled out of view, so its animations can rest. */
export function useOnScreen(ref: RefObject<Element | null>) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!ref.current) return;
    const watch = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [ref]);
  return visible;
}
