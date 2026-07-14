import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App, { formatTimestamp } from './App';

const mockSupabase = vi.hoisted(() => ({
  from: vi.fn(),
  channel: vi.fn(),
  removeChannel: vi.fn(),
}));

vi.mock('./supabase', () => ({
  supabase: mockSupabase,
}));

beforeEach(() => {
  mockSupabase.from.mockReset();
  mockSupabase.channel.mockReset();
  mockSupabase.removeChannel.mockReset();

  mockSupabase.from.mockImplementation(() => ({
    select: vi.fn(() => ({
      order: vi.fn(() => Promise.resolve({ data: [], error: null })),
    })),
    insert: vi.fn(() => ({
      select: vi.fn(() => ({
        single: vi.fn(() => Promise.resolve({ data: null, error: null })),
      })),
    })),
    update: vi.fn(() => ({
      eq: vi.fn(() => Promise.resolve({ error: null })),
    })),
    delete: vi.fn(() => ({
      eq: vi.fn(() => Promise.resolve({ error: null })),
    })),
  }));

  mockSupabase.channel.mockReturnValue({
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn(() => 'subscribed'),
  });
});

describe('Baby Yahya page', () => {
  it('renders the welcome heading', () => {
    render(<App />);
    expect(screen.getByText(/Alhamdulillah!/i)).toBeInTheDocument();
  });

  it('does not render hardcoded sample duas by default', () => {
    render(<App />);
    expect(screen.queryByText(/Aisha/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Bilal/i)).not.toBeInTheDocument();
  });

  it('formats recent timestamps as just now', () => {
    expect(formatTimestamp(new Date(Date.now() - 45_000).toISOString())).toBe('Just now');
  });

  it('removes a dua from the list when delete is clicked', async () => {
    mockSupabase.from.mockImplementation(() => ({
      select: vi.fn(() => ({
        order: vi.fn(() => Promise.resolve({
          data: [{ id: 1, name: 'Aisha', message: 'May Allah accept it.', created_at: new Date().toISOString() }],
          error: null,
        })),
        eq: vi.fn(() => Promise.resolve({
          data: [{ id: 1, deleted_at: new Date().toISOString() }],
          error: null,
        })),
      })),
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: null, error: null })),
        })),
      })),
      update: vi.fn(() => ({
        eq: vi.fn(() => Promise.resolve({ error: null })),
      })),
      delete: vi.fn(() => ({
        eq: vi.fn(() => Promise.resolve({ error: null })),
      })),
    }));

    render(<App />);

    expect(await screen.findByText('Aisha')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /delete/i }));

    await waitFor(() => {
      expect(screen.queryByText('Aisha')).not.toBeInTheDocument();
    });
  });

  it('keeps the dua visible if the server still reports it as active', async () => {
    mockSupabase.from.mockImplementation(() => ({
      select: vi.fn(() => ({
        order: vi.fn(() => Promise.resolve({
          data: [{ id: 2, name: 'Bilal', message: 'May Allah accept it.', created_at: new Date().toISOString() }],
          error: null,
        })),
        eq: vi.fn(() => Promise.resolve({
          data: [{ id: 2, deleted_at: null }],
          error: null,
        })),
      })),
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: null, error: null })),
        })),
      })),
      update: vi.fn(() => ({
        eq: vi.fn(() => Promise.resolve({ error: null })),
      })),
      delete: vi.fn(() => ({
        eq: vi.fn(() => Promise.resolve({ error: null })),
      })),
    }));

    render(<App />);

    expect(await screen.findByText('Bilal')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /delete/i }));

    await waitFor(() => {
      expect(screen.getByText('Bilal')).toBeInTheDocument();
    });
  });
});
