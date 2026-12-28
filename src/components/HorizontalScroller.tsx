import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HorizontalScrollerProps {
  children: React.ReactNode;
  className?: string;
  trackClassName?: string;
  showArrows?: boolean;
  ariaLabel?: string;
}

export const HorizontalScroller: React.FC<HorizontalScrollerProps> = ({
  children,
  className = '',
  trackClassName = '',
  showArrows = true,
  ariaLabel,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{ active: boolean; startX: number; startScroll: number; moved: boolean }>({
    active: false,
    startX: 0,
    startScroll: 0,
    moved: false,
  });

  const updateScrollEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    updateScrollEdges();

    const ro = new ResizeObserver(updateScrollEdges);
    ro.observe(el);
    window.addEventListener('resize', updateScrollEdges);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScrollEdges);
    };
  }, [updateScrollEdges, children]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = trackRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;

    dragRef.current = {
      active: true,
      startX: e.clientX,
      startScroll: el.scrollLeft,
      moved: false,
    };
    setIsDragging(false);
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const el = trackRef.current;
      if (!el) return;
      const dx = e.clientX - dragRef.current.startX;
      if (!dragRef.current.moved && Math.abs(dx) > 5) {
        dragRef.current.moved = true;
        setIsDragging(true);
      }
      if (dragRef.current.moved) {
        el.scrollLeft = dragRef.current.startScroll - dx;
      }
    };

    const onPointerUp = () => {
      if (!dragRef.current.active) return;
      dragRef.current.active = false;
      if (dragRef.current.moved) {
        // Keep moved=true briefly so click capture swallows the accidental release click
        setTimeout(() => {
          dragRef.current.moved = false;
        }, 0);
      }
      setIsDragging(false);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.moved) {
      e.stopPropagation();
      e.preventDefault();
      dragRef.current.moved = false;
    }
  };

  const scrollByStep = (delta: number) => {
    trackRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const maskClass =
    canLeft && canRight
      ? 'mask-both'
      : canLeft
        ? 'mask-left'
        : canRight
          ? 'mask-right'
          : '';

  return (
    <div className={`h-scroller-wrap ${className}`}>
      {showArrows && canLeft && (
        <button
          type="button"
          className="h-scroller-arrow left"
          onClick={() => scrollByStep(-280)}
          aria-label="Scroll left"
        >
          <ChevronLeft size={17} />
        </button>
      )}

      <div
        ref={trackRef}
        className={`h-scroller-track ${maskClass} ${isDragging ? 'is-dragging' : ''} ${trackClassName}`}
        role="toolbar"
        aria-label={ariaLabel}
        onScroll={updateScrollEdges}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onClickCapture={handleClickCapture}
      >
        {children}
      </div>

      {showArrows && canRight && (
        <button
          type="button"
          className="h-scroller-arrow right"
          onClick={() => scrollByStep(280)}
          aria-label="Scroll right"
        >
          <ChevronRight size={17} />
        </button>
      )}
    </div>
  );
};
