import React from 'react';
import logoPadrao from '@/assets/iead-logo-certificado.png';

/**
 * Carta de agradecimento ao dizimista — A4 retrato (794 × 1123 px a 96 dpi).
 * Modelo aprovado em 12/12/2026. Não mostra valores.
 *
 * d: { nome, feminino, periodoCurto, periodoTexto, dataCarta, igreja,
 *      cidadeIgreja, pastor, responsavel, congregacao, logoUrl, assinaturaUrl }
 */
export const CARTA_LARGURA = 794;
export const CARTA_ALTURA = 1123;

export const FONTES_CARTA_URL =
  'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;1,9..144,500&family=Lora:ital,wght@0,400;0,600;1,400&display=swap';

const Assinatura = ({ url }) =>
  url ? <img src={url} alt="" crossOrigin="anonymous" style={{ height: 50, maxWidth: 240, objectFit: 'contain', display: 'block', margin: '0 auto -4px' }} /> : <div style={{ height: 46 }} />;

export default function CartaDizimista({ d }) {
  return (
    <div
      className="carta-pagina"
      style={{ width: CARTA_LARGURA, height: CARTA_ALTURA, boxSizing: 'border-box', position: 'relative', background: '#ffffff', fontFamily: 'Lora, Georgia, serif', color: '#1f2937', overflow: 'hidden' }}
    >
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, right: 0, height: 10, display: 'flex' }}>
        <div style={{ flex: 62, background: '#1e4fa3' }} />
        <div style={{ flex: 38, background: '#f07a1a' }} />
      </div>
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, bottom: 0, right: 0, height: 6, display: 'flex' }}>
        <div style={{ flex: 38, background: '#f07a1a' }} />
        <div style={{ flex: 62, background: '#1e4fa3' }} />
      </div>
      <div aria-hidden="true" style={{ position: 'absolute', right: -70, bottom: 60, width: 300, height: 300, opacity: 0.06 }}>
        <svg width="300" height="300" viewBox="0 0 300 300" style={{ display: 'block' }}>
          <path d="M150 20 C 95 110, 70 150, 70 195 a80 80 0 0 0 160 0 c0 -45 -25 -85 -80 -175 z" fill="#f07a1a" />
        </svg>
      </div>

      <div style={{ position: 'absolute', top: 56, left: 76, right: 76, bottom: 60, display: 'flex', flexDirection: 'column' }}>
        <header style={{ display: 'flex', alignItems: 'center', gap: 18, paddingBottom: 18, borderBottom: '1.5px solid #e5e7eb' }}>
          <img src={d.logoUrl || logoPadrao} alt="Logo da igreja" crossOrigin="anonymous" style={{ height: 74, width: 'auto', maxWidth: 120, objectFit: 'contain' }} />
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontFamily: 'Fraunces, Georgia, serif', fontWeight: 600, fontSize: 19, color: '#1e3a8a' }}>{d.igreja}</p>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: '#6b7280' }}>{d.cidadeIgreja ? `${d.cidadeIgreja} · ` : ''}Tesouraria</p>
          </div>
        </header>

        <p style={{ margin: '26px 0 0', textAlign: 'right', fontSize: 14, color: '#4b5563' }}>{d.dataCarta}</p>
        <h1 style={{ margin: '18px 0 0', fontFamily: 'Fraunces, Georgia, serif', fontWeight: 600, fontSize: 30, color: '#1e3a8a' }}>Carta de agradecimento</h1>
        <p style={{ margin: '4px 0 0', fontSize: 14, letterSpacing: '.08em', textTransform: 'uppercase', color: '#c2410c' }}>Aos dizimistas fiéis · {d.periodoCurto}</p>

        <div style={{ marginTop: 26, display: 'flex', flexDirection: 'column', gap: 14, fontSize: 16, lineHeight: 1.7, textAlign: 'justify' }}>
          <p style={{ margin: 0 }}>
            {d.feminino ? 'Amada irmã' : 'Amado irmão'} <strong>{d.nome}</strong>,
          </p>
          <p style={{ margin: 0 }}>A Paz do Senhor Jesus Cristo esteja convosco.</p>
          <p style={{ margin: 0 }}>
            Em nome da {d.igreja}{d.cidade ? ` em ${d.cidade}` : ''}, queremos expressar nossa sincera gratidão pela sua fidelidade na devolução dos dízimos {d.periodoTexto}.
          </p>
          <p style={{ margin: 0 }}>
            Sua contribuição, entregue com amor e fé, tem sido instrumento de Deus para a manutenção da obra: o cuidado com a casa do Senhor, o amparo aos irmãos, o apoio às
            missões e a pregação do Evangelho em nossa cidade.
          </p>
          <p style={{ margin: 0 }}>Oramos para que o Senhor, que vê em secreto, continue abençoando abundantemente a sua vida e a sua família.</p>
        </div>

        <figure style={{ margin: '26px 0 0', padding: '20px 26px', background: '#fff7ed', borderRadius: 12, position: 'relative' }}>
          <div aria-hidden="true" style={{ position: 'absolute', left: 16, top: 12, width: 34, height: 28 }}>
            <svg width="34" height="28" viewBox="0 0 34 28" style={{ display: 'block' }}>
              <path d="M2 26V16C2 8 6 3 14 1l1 3c-5 2-7 5-7 9h6v13zM20 26V16c0-8 4-13 12-15l1 3c-5 2-7 5-7 9h6v13z" fill="#fdba74" />
            </svg>
          </div>
          <blockquote style={{ margin: 0, paddingLeft: 34, fontFamily: 'Fraunces, Georgia, serif', fontStyle: 'italic', fontSize: 19, lineHeight: 1.55, color: '#7c2d12' }}>
            Cada um contribua segundo propôs no seu coração, não com tristeza ou por necessidade; porque Deus ama ao que dá com alegria.
          </blockquote>
          <figcaption style={{ marginTop: 8, textAlign: 'right', fontSize: 14, fontWeight: 600, color: '#c2410c' }}>2 Coríntios 9.7</figcaption>
        </figure>

        <p style={{ margin: '26px 0 0', fontSize: 16 }}>Com gratidão, em Cristo,</p>

        <div style={{ marginTop: 'auto', display: 'flex', gap: 48, alignItems: 'flex-end' }}>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <Assinatura url={d.assinaturaUrl} />
            <div style={{ borderTop: '1.5px solid #374151', paddingTop: 6, fontSize: 15, fontWeight: 600 }}>{d.pastor}</div>
            <div style={{ fontSize: 13, color: '#6b7280' }}>Pastor Presidente</div>
          </div>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ height: 46 }} />
            <div style={{ borderTop: '1.5px solid #374151', paddingTop: 6, fontSize: 15, fontWeight: 600 }}>{d.responsavel || ' '}</div>
            <div style={{ fontSize: 13, color: '#6b7280' }}>Obreiro responsável{d.congregacao ? ` · ${d.congregacao}` : ''}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
