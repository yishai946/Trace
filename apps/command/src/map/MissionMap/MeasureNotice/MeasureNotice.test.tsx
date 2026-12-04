import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MeasureNotice } from '.';

describe('MeasureNotice', () => {
  it('explains how to start before there are two points', () => {
    render(<MeasureNotice points={[[35, 31]]} />);
    expect(screen.getByText(/לחץ על המפה להתחלת מדידה/)).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('announces the total and the last leg', () => {
    render(
      <MeasureNotice
        points={[
          [35, 31],
          [35, 31.01],
          [35, 31.02],
        ]}
      />,
    );
    expect(screen.getByRole('status').textContent).toMatch(/סה״כ 2\.2\d ק״מ · קטע אחרון 1\.1\d ק״מ/);
  });
});
