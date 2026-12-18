import { ImageResponse } from 'next/og'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#080D16',
          color: '#F8FAFC',
          padding: 72,
          borderTop: '10px solid #0E9F6E',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <div style={{ display: 'flex', fontSize: 32, fontWeight: 700, letterSpacing: 6 }}>
            ATLAS
          </div>
          <div style={{ display: 'flex', fontSize: 22, color: '#94A3B8', letterSpacing: 2 }}>
            50 ГОРОДОВ МИРА · ЖИТЬ И ТУРИЗМ
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', fontSize: 66, fontWeight: 700, lineHeight: 1.08, letterSpacing: -2 }}>
            На твой бюджет открыты десятки городов мира
          </div>
          <div style={{ display: 'flex', fontSize: 28, color: '#94A3B8' }}>
            Живая карта уровня жизни, отпуска с перелётом, погода и курсы валют в реальном времени
          </div>
        </div>

        <div style={{ display: 'flex', gap: 28, fontSize: 22, color: '#CBD5E1' }}>
          <span style={{ color: '#0E9F6E' }}>● С запасом</span>
          <span style={{ color: '#3B82F6' }}>● Норма</span>
          <span style={{ color: '#D97706' }}>● Впритык</span>
          <span style={{ color: '#EF4444' }}>● Минус</span>
        </div>
      </div>
    ),
    size
  )
}
