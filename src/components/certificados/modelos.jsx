import React from 'react';
import logoPadrao from '@/assets/iead-logo-certificado.png';

/**
 * Modelos de certificado (A4 paisagem = 1123 × 794 px a 96 dpi).
 * Aprovados no protótipo de 12/12/2026. Medidas em px fixos: a tela mostra
 * uma prévia reduzida e a exportação usa o tamanho real.
 *
 * Toda decoração é SVG/HTML simples (sem mask/blend) para sair igual no
 * PDF gerado pelo html2canvas.
 */

export const LARGURA = 1123;
export const ALTURA = 794;

export const FONTES_CERTIFICADO_URL =
  'https://fonts.googleapis.com/css2?family=Great+Vibes&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Dancing+Script:wght@500;700&family=Lora:ital,wght@0,400;0,600;1,400;1,500&family=Montserrat:wght@500;600;700;800;900&family=Source+Serif+4:ital,wght@0,400;0,600;1,400&display=swap';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** 'AAAA-MM-DD' → '15 de novembro de 2026' (linha em branco se vazio). */
export const dataExtenso = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${Number(m[3])} de ${MESES[Number(m[2]) - 1]} de ${m[1]}` : '____ de ____________ de ______';
};

const LINHA = '______________________________';
const Assinatura = ({ url, cor }) =>
  url ? (
    <img src={url} alt="" crossOrigin="anonymous" style={{ height: 58, maxWidth: 260, objectFit: 'contain', display: 'block', margin: '0 auto -6px' }} />
  ) : (
    <div style={{ height: 52, borderColor: cor }} />
  );

const Logo = ({ src, size, style }) => (
  <img src={src || logoPadrao} alt="Logo da igreja" crossOrigin="anonymous" style={{ height: size, width: 'auto', maxWidth: size * 1.6, objectFit: 'contain', ...style }} />
);

/* ------------------------------------------------------------------ */
/* Ordenação / Consagração de Obreiro                                  */
/* ------------------------------------------------------------------ */
/**
 * Enfeites posicionados: o SVG fica dentro de um div absoluto e o espelhamento
 * é feito dentro do SVG (o html2canvas ignora SVG absoluto e transform em SVG).
 */
const Posicionado = ({ pos, children, w, h }) => (
  <div aria-hidden="true" style={{ position: 'absolute', width: w, height: h, ...pos }}>
    {children}
  </div>
);
const espelho = (flip, w, h) =>
  flip === 'x' ? `translate(${w} 0) scale(-1 1)` : flip === 'y' ? `translate(0 ${h}) scale(1 -1)` : flip === 'xy' ? `translate(${w} ${h}) scale(-1 -1)` : undefined;

const Arabesco = ({ pos, flip }) => (
  <Posicionado pos={pos} w={170} h={170}>
  <svg width="170" height="170" viewBox="0 0 170 170" style={{ display: 'block' }}>
    <g fill="none" stroke="#b8892e" strokeWidth="2.2" strokeLinecap="round" transform={espelho(flip, 170, 170)}>
      <path d="M10 160 C 20 110, 40 80, 90 70 C 60 90, 48 115, 46 150" />
      <path d="M10 160 C 40 140, 70 135, 110 140 C 80 120, 55 125, 30 150" />
      <path d="M60 100 C 70 70, 95 55, 125 60" />
      <path d="M95 120 C 120 105, 140 110, 155 125" />
      <circle cx="125" cy="60" r="4" fill="#c9a24a" />
      <circle cx="155" cy="125" r="4" fill="#c9a24a" />
    </g>
  </svg>
  </Posicionado>
);

/** Faixa de guilhoché: padrão cruzado só na moldura (SVG, compatível com PDF). */
const MolduraGuilloche = () => (
  <svg aria-hidden="true" width={LARGURA} height={ALTURA} viewBox={`0 0 ${LARGURA} ${ALTURA}`} style={{ position: 'absolute', inset: 0 }}>
    <defs>
      <pattern id="cert-guilloche" width="7" height="7" patternUnits="userSpaceOnUse">
        <path d="M0 0 L7 7 M7 0 L0 7" stroke="rgba(150,118,70,.45)" strokeWidth="1" />
      </pattern>
    </defs>
    <path fillRule="evenodd" fill="url(#cert-guilloche)" d={`M22 22 H${LARGURA - 22} V${ALTURA - 22} H22 Z M38 38 V${ALTURA - 38} H${LARGURA - 38} V38 Z`} />
    <rect x="22" y="22" width={LARGURA - 44} height={ALTURA - 44} fill="none" stroke="#9a7846" strokeWidth="1.5" />
    <rect x="44" y="44" width={LARGURA - 88} height={ALTURA - 88} fill="none" stroke="#b8975f" strokeWidth="1" />
    <rect x="50" y="50" width={LARGURA - 100} height={ALTURA - 100} fill="none" stroke="#c5a45e" strokeWidth="1" />
    <rect x="53" y="53" width={LARGURA - 106} height={ALTURA - 106} fill="none" stroke="#c5a45e" strokeWidth="1" />
  </svg>
);

export function CertificadoOrdenacao({ d }) {
  return (
    <div className="cert-pagina" style={{ width: LARGURA, height: ALTURA, boxSizing: 'border-box', position: 'relative', background: '#fbf7ee', fontFamily: "'Cormorant Garamond', Georgia, serif", color: '#3b2a1a', overflow: 'hidden' }}>
      <MolduraGuilloche />
      <Arabesco pos={{ left: 48, bottom: 48 }} />
      <Arabesco pos={{ right: 48, bottom: 48 }} flip="x" />
      <div style={{ position: 'absolute', top: 70, left: 120, right: 120, bottom: 70, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <Logo src={d.logoUrl} size={58} />
        <p style={{ margin: '6px 0 0', fontSize: 17, fontWeight: 700, letterSpacing: '.18em', textTransform: 'uppercase', color: '#6b4e2a' }}>{d.igreja}</p>
        <p style={{ margin: '2px 0 0', fontSize: 15, color: '#7a6040' }}>{d.cidadeIgreja}</p>
        <h1 style={{ margin: '4px 0 0', padding: '0 24px', fontFamily: "'Great Vibes', cursive", fontWeight: 400, fontSize: 80, lineHeight: 1.05, color: '#8a4b1f' }}>Certificado de</h1>
        <p style={{ margin: '-6px 0 0', padding: '0 24px', fontFamily: "'Great Vibes', cursive", fontSize: 54, lineHeight: 1.1, color: '#8a4b1f' }}>Ordenação de Obreiro</p>
        <p style={{ margin: '18px 0 0', fontSize: 25, lineHeight: 1.55, maxWidth: 840 }}>
          Certificamos que{' '}
          <strong style={{ fontSize: 30, fontStyle: 'italic', color: '#2a1a0c', padding: '0 6px' }}>{d.nome || LINHA}</strong>{' '}
          foi {d.feminino ? 'consagrada' : 'consagrado'} ao ofício de <strong style={{ color: '#6b3a12' }}>{d.cargo || '______________'}</strong> em{' '}
          {dataExtenso(d.data)}, conforme aprovação da Assembleia Geral desta Igreja e segundo a Palavra de Deus em I{'\u00a0'}Timóteo{'\u00a0'}3.1-13.
        </p>
        <p style={{ margin: '10px 0 0', fontSize: 21, fontStyle: 'italic', color: '#5a4530' }}>Por ser verdade, firmamos o presente.</p>
        <p style={{ margin: '8px 0 0', fontSize: 19, color: '#5a4530' }}>{d.emissao}</p>
        <div style={{ marginTop: 'auto', width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 40, padding: '0 100px', boxSizing: 'border-box' }}>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <Assinatura url={d.assinaturaUrl} />
            <div style={{ borderTop: '1.5px solid #6b4e2a', paddingTop: 6, fontSize: 18, fontWeight: 600 }}>{d.pastor}</div>
            <div style={{ fontSize: 16, color: '#6b4e2a' }}>Pastor Presidente</div>
          </div>
          <svg aria-hidden="true" width="150" height="120" viewBox="0 0 150 120" style={{ flex: 'none' }}>
            <path d="M10 70 L40 62 L40 92 L10 100 L22 81 Z M140 70 L110 62 L110 92 L140 100 L128 81 Z" fill="#c9b48a" />
            <rect x="34" y="62" width="82" height="30" fill="#d9c79f" />
            <circle cx="75" cy="55" r="44" fill="#fbf7ee" stroke="#b8892e" strokeWidth="3" />
            <circle cx="75" cy="55" r="36" fill="none" stroke="#c9a24a" strokeWidth="1.5" strokeDasharray="3 3" />
            <path d="M75 30 v50 M58 46 h34" stroke="#8a4b1f" strokeWidth="5" strokeLinecap="round" />
          </svg>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ height: 52 }} />
            <div style={{ borderTop: '1.5px solid #6b4e2a', paddingTop: 6, fontSize: 18, fontWeight: 600 }}>{d.secretario || ' '}</div>
            <div style={{ fontSize: 16, color: '#6b4e2a' }}>Secretário(a)</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Apresentação de Criança                                             */
/* ------------------------------------------------------------------ */
const Estrela = ({ d }) => <path d={d} />;

export function CertificadoApresentacao({ d }) {
  const f = d.feminino;
  return (
    <div className="cert-pagina" style={{ width: LARGURA, height: ALTURA, boxSizing: 'border-box', position: 'relative', background: '#d9ecfb', fontFamily: 'Lora, Georgia, serif', color: '#1e3a5f', overflow: 'hidden' }}>
      <div aria-hidden="true" style={{ position: 'absolute', left: 60, top: 48, right: 48, bottom: 60, border: '3px solid #c9a24a' }} />
      <div aria-hidden="true" style={{ position: 'absolute', left: 48, top: 60, right: 60, bottom: 48, border: '3px solid #d8b762' }} />
      <Posicionado pos={{ left: 30, bottom: 26 }} w={250} h={330}>
      <svg width="250" height="330" viewBox="0 0 250 330" style={{ display: 'block' }}>
        <g stroke="#9fb3c8" strokeWidth="1.5" fill="none">
          <path d="M70 120 C 80 190, 110 220, 120 262" />
          <path d="M118 100 C 115 180, 118 220, 122 262" />
          <path d="M165 128 C 150 190, 130 220, 124 262" />
        </g>
        <ellipse cx="68" cy="88" rx="34" ry="40" fill="#f3c7b4" />
        <ellipse cx="118" cy="62" rx="36" ry="42" fill="#a9cdee" />
        <ellipse cx="168" cy="96" rx="32" ry="38" fill="#f6dfb0" />
        <path d="M58 70 q8 -14 20 -10" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".7" />
        <path d="M106 42 q8 -14 20 -10" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".7" />
        <path d="M10 300 C 10 270, 45 262, 62 276 C 70 250, 115 246, 128 272 C 145 256, 190 262, 192 292 C 215 290, 232 305, 225 322 L 14 322 C 0 318, 0 304, 10 300 Z" fill="#fff" />
        <g fill="#e8c46a">
          <Estrela d="M210 40 l5 11 12 1 -9 8 3 12 -11 -6 -11 6 3 -12 -9 -8 12 -1z" />
          <Estrela d="M28 170 l3 7 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1z" />
        </g>
      </svg>
      </Posicionado>
      <Posicionado pos={{ right: 80, bottom: 86 }} w={120} h={90}>
      <svg width="120" height="90" viewBox="0 0 120 90" style={{ display: 'block' }}>
        <g fill="#e8c46a">
          <Estrela d="M30 10 l5 11 12 1 -9 8 3 12 -11 -6 -11 6 3 -12 -9 -8 12 -1z" />
          <Estrela d="M90 46 l3 7 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1z" />
        </g>
        <path d="M40 80 C 40 64, 66 60, 76 70 C 84 58, 112 62, 110 82 Z" fill="#fff" />
      </svg>
      </Posicionado>
      <div style={{ position: 'absolute', left: 250, right: 120, top: 86, bottom: 76, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <h1 style={{ margin: 0, padding: '0 16px', fontFamily: "'Dancing Script', cursive", fontWeight: 700, fontSize: 62, lineHeight: 1.05, color: '#b07d22' }}>Certificado de Apresentação</h1>
        <p style={{ margin: '24px 0 0', fontSize: 23, lineHeight: 1.6 }}>Certificamos que</p>
        <p style={{ margin: '2px 0 0', fontFamily: "'Dancing Script', cursive", fontWeight: 700, fontSize: 46, lineHeight: 1.15, color: '#16324f' }}>{d.nome || LINHA}</p>
        <p style={{ margin: '8px 0 0', fontSize: 22, lineHeight: 1.6 }}>
          {f ? 'nascida' : 'nascido'} em <strong>{dataExtenso(d.nascimento)}</strong>, {f ? 'filha amada e esperada' : 'filho amado e esperado'} por seus pais
        </p>
        <p style={{ margin: '2px 0 0', fontSize: 24, fontStyle: 'italic', fontWeight: 600, lineHeight: 1.5, color: '#16324f' }}>{d.pais || LINHA}</p>
        <p style={{ margin: '14px 0 0', fontSize: 20, lineHeight: 1.55, color: '#9a6a1c' }}>
          {f ? 'Foi apresentada' : 'Foi apresentado'} ao Senhor Jesus Cristo,
          <br />
          conforme a Palavra de Deus em Lucas 2.22.
        </p>
        <p style={{ margin: '10px 0 0', fontSize: 19, fontStyle: 'italic' }}>
          {d.cidade ? `${d.cidade}, ` : ''}
          {dataExtenso(d.data)}
        </p>
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Assinatura url={d.assinaturaUrl} />
          <div style={{ width: 340, borderTop: '1.5px solid #1e3a5f', paddingTop: 6, fontSize: 17, fontWeight: 600 }}>{d.pastor}</div>
          <div style={{ fontSize: 15 }}>Pastor Presidente</div>
          <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
            <Logo src={d.logoUrl} size={40} />
            <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: '.03em' }}>
              {d.igreja} · {d.cidadeIgreja}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Batismo                                                             */
/* ------------------------------------------------------------------ */
const Canto = ({ pos, flip }) => (
  <Posicionado pos={pos} w={130} h={130}>
  <svg width="130" height="130" viewBox="0 0 130 130" style={{ display: 'block' }}>
    <g fill="none" stroke="#b8892e" strokeWidth="3" strokeLinecap="round" transform={espelho(flip, 130, 130)}>
      <path d="M8 120 C 8 60, 40 20, 110 10" />
      <path d="M20 120 C 25 80, 45 55, 80 45 C 60 60, 52 80, 55 100" />
      <circle cx="80" cy="45" r="5" fill="#d4ac4c" />
      <path d="M110 10 c -10 10 -25 12 -35 6" />
    </g>
  </svg>
  </Posicionado>
);

export function CertificadoBatismo({ d }) {
  const f = d.feminino;
  return (
    <div className="cert-pagina" style={{ width: LARGURA, height: ALTURA, boxSizing: 'border-box', position: 'relative', background: '#ffffff', fontFamily: "'Source Serif 4', Georgia, serif", color: '#1f2937', overflow: 'hidden' }}>
      <svg aria-hidden="true" width={LARGURA} height={ALTURA} viewBox={`0 0 ${LARGURA} ${ALTURA}`} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="cert-agua" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#eaf5fd" />
            <stop offset="1" stopColor="#cfe7f8" />
          </linearGradient>
        </defs>
        <rect width={LARGURA} height={ALTURA} fill="url(#cert-agua)" opacity=".55" />
        <g fill="none" stroke="#9cc9ea" strokeWidth="1.4" opacity=".7">
          <path d="M0 560 C 140 520, 280 600, 420 560 S 700 520, 840 560 S 1050 600, 1123 570" />
          <path d="M0 600 C 160 565, 300 640, 460 600 S 740 560, 900 600 S 1080 630, 1123 610" />
          <path d="M0 640 C 150 610, 320 680, 480 640 S 760 600, 920 640 S 1090 670, 1123 650" />
          <path d="M0 190 C 160 160, 300 220, 460 190 S 760 160, 920 190 S 1090 210, 1123 195" />
        </g>
      </svg>
      <div aria-hidden="true" style={{ position: 'absolute', inset: 26, border: '10px solid #c9a24a', borderRadius: 6 }} />
      <div aria-hidden="true" style={{ position: 'absolute', inset: 42, border: '2px solid #e0c178', borderRadius: 4 }} />
      <Canto pos={{ left: 30, top: 30 }} />
      <Canto pos={{ right: 30, top: 30 }} flip="x" />
      <Canto pos={{ left: 30, bottom: 30 }} flip="y" />
      <Canto pos={{ right: 30, bottom: 30 }} flip="xy" />
      <div style={{ position: 'absolute', top: 70, left: 96, right: 96, bottom: 66, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          <div style={{ width: 130, height: 104, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Logo src={d.logoUrl} size={100} />
          </div>
          <div style={{ flex: 1, textAlign: 'center', paddingRight: 130 }}>
            <p style={{ margin: 0, fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 25, lineHeight: 1.25, letterSpacing: '.02em', textTransform: 'uppercase' }}>{d.igreja}</p>
            <p style={{ margin: '2px 0 0', fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 19, color: '#334155' }}>{d.cidadeIgreja}</p>
          </div>
        </div>
        <h1 style={{ margin: '16px 0 0', textAlign: 'center', fontFamily: 'Montserrat, sans-serif', fontWeight: 900, fontSize: 52, letterSpacing: '.02em', color: '#0b1324' }}>CERTIFICADO DE BATISMO</h1>
        <p style={{ margin: '20px 0 0', fontSize: 24, lineHeight: 1.65, textAlign: 'justify', textAlignLast: 'center' }}>
          Certificamos que <strong style={{ color: '#1d4ed8', fontFamily: 'Montserrat, sans-serif', fontWeight: 700 }}>{d.nome || LINHA}</strong>, {f ? 'foi batizada' : 'foi batizado'} em nome do Pai, do Filho e do Espírito Santo, conforme o mandamento do
          Senhor Jesus Cristo em Mateus 28.19, no dia <strong style={{ color: '#1d4ed8' }}>{dataExtenso(d.data)}</strong>
          {d.local ? `, em ${d.local}` : ''}, na {d.igreja} em {d.cidadeIgreja}.
        </p>
        <p style={{ margin: '14px 0 0', textAlign: 'right', fontSize: 21, fontStyle: 'italic' }}>{d.emissao}</p>
        <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 40 }}>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <Assinatura url={d.assinaturaUrl} />
            <div style={{ borderTop: '1.5px solid #334155', paddingTop: 6, fontSize: 18, fontWeight: 600 }}>{d.pastor}</div>
            <div style={{ fontSize: 15, color: '#475569' }}>Pastor Presidente</div>
          </div>
          <svg aria-hidden="true" width="92" height="92" viewBox="0 0 92 92" style={{ flex: 'none' }}>
            <circle cx="46" cy="46" r="42" fill="#fff" stroke="#c9a24a" strokeWidth="3" />
            <circle cx="46" cy="46" r="34" fill="none" stroke="#e0c178" strokeWidth="1.5" />
            <path d="M46 22 C 36 38, 30 46, 30 54 a16 16 0 0 0 32 0 c0 -8 -6 -16 -16 -32 z" fill="#93c5fd" stroke="#1d4ed8" strokeWidth="2" />
          </svg>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ height: 52 }} />
            <div style={{ borderTop: '1.5px solid #334155', paddingTop: 6, fontSize: 18, fontWeight: 600 }}>{d.nome || ' '}</div>
            <div style={{ fontSize: 15, color: '#475569' }}>{f ? 'Batizada' : 'Batizado'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const MODELOS = {
  ordenacao: CertificadoOrdenacao,
  apresentacao: CertificadoApresentacao,
  batismo: CertificadoBatismo,
};
