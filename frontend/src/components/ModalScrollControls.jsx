import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import './ModalScrollControls.css';

const SCROLL_STEP_PX = 275;
const SCROLL_THRESHOLD_PX = 8;

export default function ScrollableModalBody({
  children,
  className = '',
  resetKey = '',
  scrollRef: externalScrollRef = null,
}) {
  const internalScrollRef = useRef(null);
  const scrollRef = externalScrollRef || internalScrollRef;
  const contentRef = useRef(null);
  const [scrollState, setScrollState] = useState({ up: false, down: false });

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      setScrollState({ up: false, down: false });
      return;
    }
    const canUp = el.scrollTop > SCROLL_THRESHOLD_PX;
    const canDown = el.scrollHeight - el.clientHeight - el.scrollTop > SCROLL_THRESHOLD_PX;
    setScrollState(prev =>
      prev.up === canUp && prev.down === canDown ? prev : { up: canUp, down: canDown }
    );
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = 0;
    }
    updateScrollState();
  }, [resetKey, updateScrollState]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;

    updateScrollState();

    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);

    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateScrollState);
      resizeObserver.observe(el);
      if (contentRef.current) {
        resizeObserver.observe(contentRef.current);
      }
    }

    return () => {
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [updateScrollState]);

  function handleScrollBy(delta) {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ top: delta, behavior: 'smooth' });
  }

  return (
    <div className="modal-scroll-wrapper">
      <div
        className={`modal-scroll-indicator modal-scroll-indicator--top${scrollState.up ? ' visible' : ''}`}
        aria-hidden={!scrollState.up}
      >
        <button
          type="button"
          className="modal-scroll-pill"
          onClick={() => handleScrollBy(-SCROLL_STEP_PX)}
          tabIndex={scrollState.up ? 0 : -1}
          aria-label="Scroll up for more details"
        >
          <ChevronUp size={13} aria-hidden="true" />
          <span>More details above</span>
        </button>
      </div>

      <div ref={scrollRef} className={`modal-scroll-body ${className}`.trim()}>
        <div ref={contentRef} className="modal-scroll-content">
          {children}
        </div>
      </div>

      <div
        className={`modal-scroll-indicator modal-scroll-indicator--bottom${scrollState.down ? ' visible' : ''}`}
        aria-hidden={!scrollState.down}
      >
        <button
          type="button"
          className="modal-scroll-pill"
          onClick={() => handleScrollBy(SCROLL_STEP_PX)}
          tabIndex={scrollState.down ? 0 : -1}
          aria-label="Scroll down for more details"
        >
          <ChevronDown size={13} aria-hidden="true" />
          <span>More details below</span>
        </button>
      </div>
    </div>
  );
}
