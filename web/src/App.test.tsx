import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('starts, ends at the edge and starts again', () => {
    render(<App />);
    expect(screen.getByText('Ready?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.queryByText('Ready?')).toBeNull();
    wait(5000);
    expect(screen.getByText('You hit the edge')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.queryByText('You hit the edge')).toBeNull();
  });

  it('pauses and goes on', () => {
    render(<App />);
    fireEvent.keyDown(window, { code: 'ArrowUp' });
    fireEvent.keyDown(window, { code: 'Space' });
    expect(screen.getByText('Paused')).toBeTruthy();
    wait(5000);
    expect(screen.getByText('Paused')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.queryByText('Paused')).toBeNull();
  });
});
