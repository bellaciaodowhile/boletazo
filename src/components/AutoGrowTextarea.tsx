import React, { useCallback, useLayoutEffect, useRef } from 'react';

export interface AutoGrowTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  disallowLineBreaks?: boolean;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onValueChange?: (value: string) => void;
}

export function stripTextareaLineBreaks(text: string): string {
  return text.replace(/[\r\n]+/g, ' ');
}

export const AutoGrowTextarea = React.forwardRef<
  HTMLTextAreaElement,
  AutoGrowTextareaProps
>(
  (
    {
      disallowLineBreaks = true,
      value,
      rows = 1,
      className = '',
      style,
      onChange,
      onValueChange,
      onKeyDown,
      lang = 'es',
      spellCheck = true,
      ...rest
    },
    forwardedRef
  ) => {
    const innerRef = useRef<HTMLTextAreaElement | null>(null);

    const setRefs = useCallback(
      (node: HTMLTextAreaElement | null) => {
        innerRef.current = node;
        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef]
    );

    const normalizedValue =
      disallowLineBreaks && typeof value === 'string'
        ? stripTextareaLineBreaks(value)
        : value;

    const syncHeight = useCallback(() => {
      const el = innerRef.current;
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }, []);

    useLayoutEffect(() => {
      syncHeight();
    }, [normalizedValue, syncHeight]);

    useLayoutEffect(() => {
      const el = innerRef.current;
      if (!el || typeof ResizeObserver === 'undefined') return;
      const obs = new ResizeObserver(() => {
        syncHeight();
      });
      obs.observe(el);
      return () => obs.disconnect();
    }, [syncHeight]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (disallowLineBreaks && e.key === 'Enter') {
        e.preventDefault();
      }
      onKeyDown?.(e);
    };

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (disallowLineBreaks) {
        const raw = e.target.value;
        const clean = stripTextareaLineBreaks(raw);
        if (clean !== raw) {
          const cursor = e.target.selectionStart ?? clean.length;
          const diff = raw.length - clean.length;
          e.target.value = clean;
          try {
            const nextPos = Math.max(0, cursor - diff);
            e.target.setSelectionRange(nextPos, nextPos);
          } catch {
            // Ignore selection errors on unsupported inputs
          }
        }
        onValueChange?.(clean);
      } else {
        onValueChange?.(e.target.value);
      }
      onChange?.(e);
      syncHeight();
    };

    return (
      <textarea
        ref={setRefs}
        rows={rows}
        value={normalizedValue}
        lang={lang}
        spellCheck={spellCheck}
        onKeyDown={handleKeyDown}
        onChange={handleChange}
        className={`${className} resize-none overflow-hidden`}
        style={style}
        {...rest}
      />
    );
  }
);

AutoGrowTextarea.displayName = 'AutoGrowTextarea';
