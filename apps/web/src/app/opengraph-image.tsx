import { ImageResponse } from 'next/og';

export const alt = 'Pathfinder. Your reentry route: what comes next, why, and what it unlocks.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** The picture shown when someone shares a link by text or chat. */
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 80,
          background: '#17594e',
          color: '#fafaf7',
        }}
      >
        <div style={{ display: 'flex', fontSize: 44 }}>Pathfinder</div>
        <div style={{ display: 'flex', fontSize: 76, lineHeight: 1.15, maxWidth: 960 }}>
          Home from prison or jail? See what to do first.
        </div>
        <div style={{ display: 'flex', fontSize: 32, opacity: 0.85 }}>
          What comes next, why it comes next, and what it unlocks.
        </div>
      </div>
    ),
    size
  );
}
