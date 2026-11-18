import React, { useState, useRef, useEffect, useCallback } from 'react';

interface UseGripReorderOptions<T> {
  groupKey: string;
  items: T[];
  getId: (item: T) => string;
  onCommit: (reordered: T[]) => void | Promise<void>;
  disabled?: boolean;
  longPressMs?: number;
}

export function useGripReorder<T>({
  groupKey,
  items,
  getId,
  onCommit,
  disabled = false,
  longPressMs = 300,
}: UseGripReorderOptions<T>) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [draftItems, setDraftItems] = useState<T[] | null>(null);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const getIdRef = useRef(getId);
  getIdRef.current = getId;
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const draggingIdRef = useRef<string | null>(null);
  const draftRef = useRef<T[] | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartRef.current = null;
  }, []);

  const activateDrag = useCallback((id: string, isTouch = false) => {
    if (disabledRef.current || itemsRef.current.length <= 1) return;
    const snapshot = [...itemsRef.current];
    draggingIdRef.current = id;
    draftRef.current = snapshot;
    setDraggingId(id);
    setDraftItems(snapshot);
    if (isTouch && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(15);
      } catch {}
    }
  }, []);

  const moveDraggedToPoint = useCallback(
    (clientX: number, clientY: number) => {
      const activeId = draggingIdRef.current;
      const currentDraft = draftRef.current;
      if (!activeId || !currentDraft) return;

      const el = document.elementFromPoint(clientX, clientY);
      const rowEl = el?.closest(`[data-reorder-group="${groupKey}"]`) as HTMLElement | null;
      const targetId = rowEl?.getAttribute('data-reorder-id');
      if (!targetId || targetId === activeId) return;

      const fromIdx = currentDraft.findIndex((item) => getIdRef.current(item) === activeId);
      const toIdx = currentDraft.findIndex((item) => getIdRef.current(item) === targetId);
      if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;

      const next = [...currentDraft];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      draftRef.current = next;
      setDraftItems(next);
    },
    [groupKey]
  );

  const finishDrag = useCallback(() => {
    clearLongPress();
    const activeId = draggingIdRef.current;
    const finalDraft = draftRef.current;
    draggingIdRef.current = null;
    draftRef.current = null;
    setDraggingId(null);
    setDraftItems(null);

    if (!activeId || !finalDraft) return;

    const prevIds = itemsRef.current.map((item) => getIdRef.current(item));
    const nextIds = finalDraft.map((item) => getIdRef.current(item));
    const changed =
      prevIds.length === nextIds.length && prevIds.some((id, idx) => id !== nextIds[idx]);

    if (changed) {
      Promise.resolve(onCommitRef.current(finalDraft)).catch((err) => {
        console.error('Reorder commit error:', err);
      });
    }
  }, [clearLongPress]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingIdRef.current) return;
      e.preventDefault();
      moveDraggedToPoint(e.clientX, e.clientY);
    };

    const handleMouseUp = () => {
      if (draggingIdRef.current) {
        finishDrag();
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;

      if (draggingIdRef.current) {
        e.preventDefault();
        moveDraggedToPoint(touch.clientX, touch.clientY);
        return;
      }

      if (touchStartRef.current && longPressTimerRef.current !== null) {
        const dx = Math.abs(touch.clientX - touchStartRef.current.x);
        const dy = Math.abs(touch.clientY - touchStartRef.current.y);
        if (dx > 8 || dy > 8) {
          clearLongPress();
        }
      }
    };

    const handleTouchEnd = () => {
      clearLongPress();
      if (draggingIdRef.current) {
        finishDrag();
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd);
    window.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      clearLongPress();
    };
  }, [clearLongPress, finishDrag, moveDraggedToPoint]);

  const scheduleTouchLongPress = useCallback(
    (id: string, touch: React.Touch, delayMs: number) => {
      if (disabledRef.current || itemsRef.current.length <= 1) return;
      clearLongPress();
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        touchStartRef.current = null;
        activateDrag(id, true);
      }, delayMs);
    },
    [activateDrag, clearLongPress]
  );

  const getGripProps = (id: string) => ({
    onMouseDown: (e: React.MouseEvent) => {
      if (e.button !== 0 || disabled || items.length <= 1) return;
      e.preventDefault();
      e.stopPropagation();
      activateDrag(id, false);
    },
    onTouchStart: (e: React.TouchEvent) => {
      if (disabled || items.length <= 1) return;
      const touch = e.touches[0];
      if (!touch) return;
      e.stopPropagation();
      scheduleTouchLongPress(id, touch, Math.min(longPressMs, 200));
    },
  });

  const getRowProps = (id: string) => ({
    'data-reorder-group': groupKey,
    'data-reorder-id': id,
    onTouchStart: (e: React.TouchEvent) => {
      if (disabled || items.length <= 1) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, input, textarea, select, a, label')) {
        return;
      }
      const touch = e.touches[0];
      if (!touch) return;
      scheduleTouchLongPress(id, touch, longPressMs);
    },
  });

  return {
    orderedItems: draftItems ?? items,
    draggingId,
    isDragging: draggingId !== null,
    getGripProps,
    getRowProps,
  };
}
