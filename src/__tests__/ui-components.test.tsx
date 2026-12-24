// src/__tests__/ui-components.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import { SyncFlashOverlay } from '../components/ui/SyncFlashOverlay';

describe('SyncFlashOverlay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should render with the specified color', () => {
    const { container } = render(<SyncFlashOverlay color="#ff5555" />);
    const overlay = container.firstChild as HTMLElement;
    expect(overlay).toHaveStyle({ backgroundColor: '#ff5555' });
  });

  it('should be hidden from accessibility tree', () => {
    const { container } = render(<SyncFlashOverlay color="#ff5555" />);
    const overlay = container.firstChild as HTMLElement;
    expect(overlay).toHaveAttribute('aria-hidden', 'true');
  });

  it('should not block pointer events', () => {
    const { container } = render(<SyncFlashOverlay color="#ff5555" />);
    const overlay = container.firstChild as HTMLElement;
    expect(overlay).toHaveStyle({ pointerEvents: 'none' });
  });

  it('should call onComplete after animation', () => {
    const onComplete = vi.fn();
    render(<SyncFlashOverlay color="#ff5555" onComplete={onComplete} />);

    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(600);
    });

    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('should have fixed positioning', () => {
    const { container } = render(<SyncFlashOverlay color="#ff5555" />);
    const overlay = container.firstChild as HTMLElement;
    expect(overlay).toHaveStyle({ position: 'fixed' });
  });

  it('should have reduced initial opacity (0.15) for subtle effect', () => {
    const { container } = render(<SyncFlashOverlay color="#ff5555" />);
    const overlay = container.firstChild as HTMLElement;
    // Initial opacity should be 0.15 (reduced from 0.4)
    expect(overlay.style.opacity).toBe('0.15');
  });
});
