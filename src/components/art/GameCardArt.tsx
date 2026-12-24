import React from 'react';
import type { GameId } from '../../types/game';

/**
 * Arte dos cards do catalogo, na identidade do programa (navy, creme, teal e crimson, tudo chapado).
 * Todos os jogos tem vinhetas em SVG no mesmo estilo: tipografia grossa e objetos, como as cartelas do programa
 * (MEGA RESENHA, Gartic, GeoGuessr). Os bonecos de 07/11, que ilustravam os 6 jogos classicos, estao guardados em
 * `_master/cazetv/` (PNG) e `public/assets/cazetv/` (WebP), e o codigo que os usava esta na tag `cards-bonecos-0711`.
 * O movimento fica em `styles/rdb.css` (classes `rdbv-*`): calmo em repouso, mais vivo com o card em foco.
 */

const CREAM = '#F5F2EB';
const TEAL = '#17B8B8';
const CRIMSON = '#E6194B';
const NAVY = '#0a0b1e';
const HEAVY = "'Inter', 'Arial Black', sans-serif";
const ANTON = "'Anton', 'Impact', sans-serif";

const Svg: React.FC<{ children: React.ReactNode; label: string }> = ({ children, label }) => (
  <svg className="rdbv-svg" viewBox="0 0 320 200" role="img" aria-label={label} preserveAspectRatio="xMidYMid meet">
    {children}
  </svg>
);

/** Olho "pie-cut" dos bonecos do programa. */
const PieEye: React.FC<{ x: number; y: number; s?: number; skin?: string }> = ({ x, y, s = 1, skin = CREAM }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse rx="8" ry="12" fill={NAVY} />
    <path d="M0 1 L11 -9 V4 Z" fill={skin} />
  </g>
);

const MegaResenha = () => (
  <Svg label="Mega Resenha">
    <g fontFamily={HEAVY} fontWeight={900} fontSize="60" letterSpacing="-1.5">
      <text x="44" y="82" fill={CREAM}>MEGA</text>
      <text x="44" y="170" fill={CREAM}>
        RE<tspan fill={TEAL}>$</tspan>ENHA
      </text>
    </g>
    {[TEAL, TEAL, CRIMSON, CRIMSON, TEAL].map((c, i) => (
      <circle key={i} className="rdbv-dot" style={{ animationDelay: `${i * 0.22}s` }} cx={52 + i * 22} cy="104" r="7" fill={c} />
    ))}
  </Svg>
);

const ComoEuPinto = () => (
  <Svg label="Como eu pinto">
    <rect x="26" y="32" width="268" height="158" rx="10" fill={NAVY} stroke={CREAM} strokeWidth="5" />
    <g className="rdbv-draw" fill="none" stroke={CRIMSON} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="104" cy="124" r="33" pathLength={1} />
      <circle cx="212" cy="124" r="33" pathLength={1} />
      <path d="M104 124 L142 72 L196 72 L212 124" pathLength={1} />
      <path d="M142 72 L162 124 L104 124 M162 124 L196 72" pathLength={1} />
      <path d="M130 64 H154 M196 72 L190 54 L210 52" pathLength={1} />
    </g>
    <rect x="42" y="168" width="236" height="12" rx="6" fill={CREAM} />
    <rect className="rdbv-bar" x="45" y="171" width="230" height="6" rx="3" fill={TEAL} />
    {/* a dica: uma casa por letra da palavra */}
    <rect x="66" y="12" width="152" height="36" rx="6" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <path d="M82 36 H98 M108 36 H124 M134 36 H150 M160 36 H176 M186 36 H202" stroke={NAVY} strokeWidth="5" />
    <g className="rdbv-q1">
      <g transform="translate(236 82) rotate(38)" stroke={NAVY} strokeWidth="5" strokeLinejoin="round">
        <path d="M-12 -66 H12 V-4 L0 20 L-12 -4 Z" fill={TEAL} />
        <path d="M-12 -4 H12 L0 20 Z" fill={CREAM} />
        <path d="M-4.5 11 H4.5 L0 20 Z" fill={NAVY} stroke="none" />
        <rect x="-12" y="-78" width="24" height="14" rx="4" fill={CRIMSON} />
      </g>
    </g>
  </Svg>
);

const Estadios = () => (
  <Svg label="GeoGuess">
    <g fill="none" stroke={CRIMSON} strokeLinecap="round">
      {[
        [136, 62, 7],
        [122, 54, 6.4],
        [108, 46, 5.8],
        [94, 38, 5.2],
        [80, 30, 4.6]
      ].map(([rx, ry, w], i) => (
        <ellipse key={i} cx="160" cy="122" rx={rx} ry={ry} strokeWidth={w} strokeDasharray={`0.1 ${11 - i}`} />
      ))}
    </g>
    <ellipse cx="160" cy="122" rx="62" ry="21" fill={NAVY} stroke={TEAL} strokeWidth="3" />
    <path d="M160 101 V143" stroke={TEAL} strokeWidth="2.5" />
    <ellipse cx="160" cy="122" rx="11" ry="5" fill="none" stroke={TEAL} strokeWidth="2.5" />
    <ellipse className="rdbv-pin-shadow" cx="160" cy="122" rx="12" ry="4" fill={CREAM} />
    <g className="rdbv-pin">
      <path d="M160 120 C142 96 136 84 136 72 A24 24 0 0 1 184 72 C184 84 178 96 160 120 Z" fill={CREAM} stroke={NAVY} strokeWidth="4" strokeLinejoin="round" />
      <circle cx="160" cy="72" r="9" fill={CRIMSON} />
    </g>
  </Svg>
);

const QuemSouEu = () => (
  <Svg label="Quem sou eu">
    {/* camiseta, orelhas e cabeca */}
    <path d="M78 196 C80 172 104 164 132 162 H188 C216 164 240 172 242 196 Z" fill={TEAL} stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
    <path d="M136 158 Q160 184 184 158" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <circle cx="86" cy="124" r="15" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <circle cx="234" cy="124" r="15" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <path d="M90 104 C90 70 120 58 160 58 C200 58 230 70 230 104 V122 C230 156 200 174 160 174 C120 174 90 156 90 122 Z" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <path d="M88 84 H232" stroke={CRIMSON} strokeWidth="13" />
    <g className="rdbv-card">
      <rect x="114" y="6" width="92" height="84" rx="6" fill={CREAM} stroke={CRIMSON} strokeWidth="7" />
      <text x="160" y="75" textAnchor="middle" fontFamily={ANTON} fontSize="70" fill={CRIMSON}>?</text>
    </g>
    <g>
      <ellipse cx="130" cy="122" rx="17" ry="20" fill="#fff" stroke={NAVY} strokeWidth="5" />
      <ellipse cx="190" cy="122" rx="17" ry="20" fill="#fff" stroke={NAVY} strokeWidth="5" />
      <g className="rdbv-eyes">
        <PieEye x={130} y={119} skin="#fff" />
        <PieEye x={190} y={119} skin="#fff" />
      </g>
    </g>
    <ellipse cx="160" cy="138" rx="9" ry="6" fill={NAVY} />
    <path d="M140 154 Q152 146 162 154 T182 152" fill="none" stroke={NAVY} strokeWidth="5" strokeLinecap="round" />
  </Svg>
);

const OndeEstou = () => (
  <Svg label="Onde estou">
    <path
      className="rdbv-route"
      d="M30 172 C74 172 70 124 112 124 S150 164 186 146 S204 120 214 112"
      fill="none"
      stroke={TEAL}
      strokeWidth="6"
      strokeLinecap="round"
      strokeDasharray="2 16"
    />
    <circle cx="30" cy="172" r="10" fill={NAVY} stroke={CREAM} strokeWidth="5" />
    <circle cx="112" cy="124" r="8" fill={CREAM} />
    <circle cx="186" cy="146" r="8" fill={CREAM} />
    <ellipse className="rdbv-pin-shadow" cx="218" cy="114" rx="16" ry="5" fill={CREAM} />
    <g className="rdbv-pin">
      <path d="M218 112 C192 78 182 62 182 44 A36 36 0 0 1 254 44 C254 62 244 78 218 112 Z" fill={CRIMSON} stroke={NAVY} strokeWidth="4" strokeLinejoin="round" />
      <circle cx="218" cy="44" r="20" fill={CREAM} />
      <text x="218" y="57" textAnchor="middle" fontFamily={ANTON} fontSize="34" fill={NAVY}>?</text>
    </g>
  </Svg>
);

/** Jogo dos Pontinhos: os pontinhos que valem 5, 4, 3, 2, 1 e as dicas que vao abrindo. */
const Pontinhos = () => (
  <Svg label="Jogo dos Pontinhos">
    {[5, 4, 3, 2, 1].map((n, i) => {
      const r = 30 - i * 3.5;
      const cx = [46, 109, 167, 219, 264][i];
      const on = i === 0;
      return (
        <g key={n} className={on ? 'rdbv-pulse' : undefined}>
          <circle cx={cx} cy="46" r={r} fill={on ? TEAL : NAVY} stroke={on ? TEAL : CREAM} strokeWidth="5" />
          <text x={cx} y={46 + r * 0.44} textAnchor="middle" fontFamily={ANTON} fontSize={r * 1.25} fill={on ? NAVY : CREAM}>
            {n}
          </text>
        </g>
      );
    })}
    <rect x="16" y="92" width="288" height="30" fill={CREAM} />
    <rect x="16" y="92" width="32" height="30" fill={TEAL} />
    <text x="32" y="115" textAnchor="middle" fontFamily={ANTON} fontSize="23" fill={NAVY}>1</text>
    <rect x="62" y="102" width="188" height="10" fill={NAVY} />
    {[0, 1].map((i) => (
      <g key={i}>
        <rect x="18" y={132 + i * 34} width="284" height="26" fill="none" stroke={CREAM} strokeWidth="4" strokeDasharray="10 8" />
        <text x="34" y={153 + i * 34} textAnchor="middle" fontFamily={ANTON} fontSize="22" fill={CREAM}>{i + 2}</text>
        <path d={`M274 ${144 + i * 34} v-3 a6 6 0 0 1 12 0 v3`} fill="none" stroke={CRIMSON} strokeWidth="4" />
        <rect x="269" y={143 + i * 34} width="22" height="12" fill={CRIMSON} />
      </g>
    ))}
  </Svg>
);

const Mimica = () => (
  <Svg label="Mímica">
    {/* o rosto mudo: o ziper fecha a boca e as maos falam por ele */}
    <ellipse cx="160" cy="112" rx="120" ry="80" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <path d="M160 22 V8" stroke={CRIMSON} strokeWidth="9" strokeLinecap="round" />
    <path d="M78 50 C74 22 122 14 160 14 C206 14 250 26 242 52 C236 66 84 66 78 50 Z" fill={CRIMSON} stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
    <g className="rdbv-eyes">
      <PieEye x={122} y={97} s={1.5} />
      <PieEye x={198} y={97} s={1.5} />
    </g>
    <path d="M98 74 Q118 64 138 74 M182 74 Q202 64 222 74" fill="none" stroke={NAVY} strokeWidth="6" strokeLinecap="round" />
    <path d="M70 142 H250" stroke={NAVY} strokeWidth="18" strokeLinecap="round" strokeDasharray="1 17" />
    <path className="rdbv-zip-line" d="M70 142 H250" stroke={CRIMSON} strokeWidth="7" strokeLinecap="round" pathLength={1} />
    <g className="rdbv-zip">
      <rect x="56" y="125" width="28" height="34" rx="5" fill={CRIMSON} stroke={NAVY} strokeWidth="5" />
      <rect x="64" y="155" width="12" height="24" rx="5" fill={CRIMSON} stroke={NAVY} strokeWidth="5" />
    </g>
    {[1, -1].map((lado) => (
      <g key={lado} transform={lado === 1 ? undefined : 'translate(320 0) scale(-1 1)'}>
        <g className="rdbv-card" style={{ animationDelay: lado === 1 ? '0s' : '-2.2s' }}>
          <path d="M22 196 V166 C14 156 8 146 14 142 C20 138 25 146 29 151 V122 C29 113 41 113 41 122 V116 C41 107 53 107 53 116 V122 C53 114 65 114 65 123 V166 L62 196 Z" fill={CREAM} stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
          <path d="M41 122 V146 M53 122 V146" stroke={NAVY} strokeWidth="4" strokeLinecap="round" />
          <rect x="17" y="178" width="50" height="18" rx="5" fill={TEAL} stroke={NAVY} strokeWidth="5" />
        </g>
      </g>
    ))}
    <g className="rdbv-shh" fill="none" stroke={TEAL} strokeWidth="6" strokeLinecap="round">
      <path d="M22 96 L10 84 M44 92 V76" />
      <path d="M298 96 L310 84 M276 92 V76" />
    </g>
  </Svg>
);

const Board: React.FC<{ x: number; tilt: number }> = ({ x, tilt }) => (
  <g transform={`rotate(${tilt} ${x + 62} 100)`}>
    <rect x={x + 54} y="118" width="16" height="78" fill={CREAM} stroke={NAVY} strokeWidth="4" />
    <rect x={x} y="30" width="124" height="96" rx="6" fill={CREAM} stroke={CRIMSON} strokeWidth="6" />
    <g fontFamily={ANTON} fontSize="52" textAnchor="middle" fill={NAVY}>
      <text className="rdbv-word-a" x={x + 62} y="97">MAR</text>
      <text className="rdbv-word-b" x={x + 62} y="97">SOL</text>
    </g>
  </g>
);

const Repetente = () => (
  <Svg label="Repetente">
    <Board x={18} tilt={-4} />
    <Board x={178} tilt={4} />
    <g className="rdbv-equal">
      <circle cx="160" cy="76" r="25" fill={TEAL} stroke={NAVY} strokeWidth="5" />
      <path d="M148 77 L157 86 L173 66" fill="none" stroke={NAVY} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </Svg>
);

const Respostas = () => (
  <Svg label="Respostas sem perguntas">
    <rect x="34" y="12" width="252" height="102" rx="6" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <rect x="34" y="12" width="112" height="28" fill={CRIMSON} />
    <text x="44" y="32" fontFamily={HEAVY} fontWeight={900} fontSize="17" fill={CREAM}>RESPOSTA</text>
    <text x="160" y="104" textAnchor="middle" fontFamily={ANTON} fontSize="66" fill={NAVY}>1958</text>
    {[0, 1, 2, 3, 4].map((i) => (
      <g key={i} className="rdbv-tile" style={{ animationDelay: `${i * 0.5}s`, transformOrigin: `${59 + i * 50.5}px 159px` }}>
        <rect x={37 + i * 50.5} y="130" width="44" height="58" rx="4" fill={i === 2 ? CRIMSON : NAVY} stroke={i === 2 ? CRIMSON : TEAL} strokeWidth="5" />
        <text x={59 + i * 50.5} y="174" textAnchor="middle" fontFamily={ANTON} fontSize="38" fill={i === 2 ? CREAM : TEAL}>
          {i === 2 ? '?' : i + 1}
        </text>
      </g>
    ))}
  </Svg>
);

/* ---- Os 6 jogos classicos, redesenhados como vinhetas (os bonecos de 07/11 ficam guardados em _master/) ---- */

const Limite = () => (
  <Svg label="Jogo do Limite">
    {/* coroa e botao do cronometro */}
    <rect x="150" y="16" width="20" height="18" fill={CREAM} stroke={NAVY} strokeWidth="4" />
    <rect x="138" y="2" width="44" height="18" rx="4" fill={TEAL} stroke={NAVY} strokeWidth="4" />
    <rect x="-11" y="-9" width="22" height="18" rx="4" fill={CRIMSON} stroke={NAVY} strokeWidth="4" transform="translate(222 48) rotate(45)" />
    <circle cx="160" cy="114" r="84" fill={TEAL} stroke={NAVY} strokeWidth="5" />
    <circle cx="160" cy="114" r="70" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    {/* zona de estouro: passou daqui, perdeu */}
    <path d="M160 114 L160 46.5 A67.5 67.5 0 0 1 218.5 80.25 Z" fill={CRIMSON} />
    <path d="M160 46 V114" stroke={NAVY} strokeWidth="5" />
    <path d="M178 66 L190 78 M190 66 L178 78" stroke={CREAM} strokeWidth="6" strokeLinecap="round" />
    {[60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => (
      <path key={a} d={a % 90 ? 'M160 50 V60' : 'M160 50 V65'} stroke={NAVY} strokeWidth={a % 90 ? 4 : 6} transform={`rotate(${a} 160 114)`} />
    ))}
    <g className="rdbv-needle" style={{ transformOrigin: '160px 114px' }}>
      <path d="M160 130 L152 112 L160 58 L168 112 Z" fill={NAVY} />
    </g>
    <circle cx="160" cy="114" r="11" fill={NAVY} />
    <circle cx="160" cy="114" r="4" fill={CREAM} />
  </Svg>
);

const Duvido = () => (
  <Svg label="Jogo do Duvido">
    <path
      d="M24 40 H150 a12 12 0 0 1 12 12 V112 a12 12 0 0 1 -12 12 H84 L58 150 V124 H24 a12 12 0 0 1 -12 -12 V52 a12 12 0 0 1 12 -12 Z"
      fill={CREAM}
      stroke={NAVY}
      strokeWidth="5"
      strokeLinejoin="round"
    />
    <g fontFamily={ANTON} fontSize="64" textAnchor="middle" fill={NAVY}>
      <text className="rdbv-cyc-a" x="87" y="106">5</text>
      <text className="rdbv-cyc-b" x="87" y="106">6</text>
      <text className="rdbv-cyc-c" x="87" y="106">7!</text>
    </g>
    <g className="rdbv-shake" style={{ transformOrigin: '236px 120px' }}>
      <path
        d="M176 70 H296 a12 12 0 0 1 12 12 V150 a12 12 0 0 1 -12 12 H276 V188 L246 162 H176 a12 12 0 0 1 -12 -12 V82 a12 12 0 0 1 12 -12 Z"
        fill={CRIMSON}
        stroke={NAVY}
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <text x="236" y="142" textAnchor="middle" fontFamily={ANTON} fontSize="66" fill={CREAM}>?!</text>
    </g>
  </Svg>
);

const Proibido = () => (
  <Svg label="Jogo do Proibido">
    <rect x="96" y="44" width="178" height="142" rx="8" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <rect x="96" y="44" width="178" height="38" fill={TEAL} stroke={NAVY} strokeWidth="5" />
    <rect x="116" y="56" width="92" height="14" rx="3" fill={NAVY} />
    {[100, 128, 156].map((y, i) => (
      <g key={y}>
        <rect x="116" y={y} width={i === 1 ? 118 : 96} height="14" rx="3" fill={NAVY} opacity="0.85" />
        <path className="rdbv-strike" style={{ animationDelay: `${i * 0.5}s` }} d={`M108 ${y + 7} H${i === 1 ? 242 : 220}`} stroke={CRIMSON} strokeWidth="6" strokeLinecap="round" pathLength={1} />
      </g>
    ))}
    {/* sirene */}
    <g>
      <g className="rdbv-flash" stroke={CRIMSON} strokeWidth="6" strokeLinecap="round">
        <path d="M58 28 V10 M26 44 L12 32 M90 44 L104 32" />
      </g>
      <path d="M30 96 V72 a28 28 0 0 1 56 0 V96 Z" fill={CRIMSON} stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
      <rect x="20" y="94" width="76" height="18" rx="4" fill={CREAM} stroke={NAVY} strokeWidth="5" />
      <path d="M46 78 a12 12 0 0 1 12 -12" fill="none" stroke={CREAM} strokeWidth="5" strokeLinecap="round" />
    </g>
  </Svg>
);

const Nota = () => (
  <Svg label="Jogo da Nota">
    <g className="rdbv-card" style={{ transformOrigin: '160px 190px' }}>
      <rect x="148" y="116" width="24" height="80" rx="6" fill={CRIMSON} stroke={NAVY} strokeWidth="5" />
      <circle cx="160" cy="66" r="64" fill={CREAM} stroke={NAVY} strokeWidth="5" />
      <circle cx="160" cy="66" r="50" fill="none" stroke={CRIMSON} strokeWidth="8" />
      <g fontFamily={ANTON} fontSize="74" textAnchor="middle" fill={NAVY}>
        <text className="rdbv-cyc-a" x="160" y="94">8</text>
        <text className="rdbv-cyc-b" x="160" y="94">3</text>
        <text className="rdbv-cyc-c" x="160" y="94">10</text>
      </g>
      {/* a luva que levanta a plaquinha */}
      <g stroke={NAVY} strokeWidth="5" strokeLinejoin="round">
        <path d="M136 196 V168 C130 152 146 146 152 158 L158 170 V196 Z" fill={CREAM} />
        <rect x="146" y="156" width="42" height="15" rx="7.5" fill={CREAM} />
        <rect x="146" y="169" width="45" height="15" rx="7.5" fill={CREAM} />
        <rect x="146" y="182" width="40" height="14" rx="7" fill={CREAM} />
      </g>
    </g>
    {[
      [46, 48, TEAL, 0],
      [66, 146, CRIMSON, 0.7],
      [270, 140, TEAL, 1.4],
      [262, 44, CRIMSON, 2.1]
    ].map(([x, y, c, d], i) => (
      <g key={i} transform={`translate(${x} ${y}) scale(1.35)`}>
        <path
          className="rdbv-dot"
          style={{ animationDelay: `${d}s` }}
          d="M0 -14 L4 -4 L14 0 L4 4 L0 14 L-4 4 L-14 0 L-4 -4 Z"
          fill={c as string}
        />
      </g>
    ))}
  </Svg>
);

const TemOuNaoTem = () => (
  <Svg label="Tem ou Não Tem">
    <rect x="50" y="14" width="220" height="176" rx="8" fill={NAVY} stroke={CREAM} strokeWidth="5" />
    {[0, 1, 2, 3, 4].map((i) => (
      <g key={i}>
        <rect x="64" y={28 + i * 31} width="192" height="23" rx="3" fill={CRIMSON} />
        <g className="rdbv-reveal" style={{ animationDelay: `${i * 0.6}s` }}>
          <rect x="64" y={28 + i * 31} width="192" height="23" rx="3" fill={i === 0 ? TEAL : CREAM} />
          <rect x="96" y={35 + i * 31} width={110 - i * 14} height="9" rx="2" fill={NAVY} />
          <text x="244" y={46 + i * 31} textAnchor="end" fontFamily={ANTON} fontSize="18" fill={NAVY}>{[38, 24, 17, 11, 7][i]}</text>
        </g>
        <text x="80" y={46 + i * 31} textAnchor="middle" fontFamily={ANTON} fontSize="18" fill={NAVY}>{i + 1}</text>
      </g>
    ))}
  </Svg>
);

const PerguntasEVerdades = () => (
  <Svg label="Perguntas e Verdades">
    {[
      [-24, TEAL, '?', '3'],
      [24, TEAL, '?', '7'],
      [0, CRIMSON, '!', 'K']
    ].map(([ang, c, t, n], i) => (
      <g key={i} className="rdbv-fan" style={{ transformOrigin: '160px 226px', ['--rdbv-a' as string]: `${ang}deg` }}>
        <rect x="112" y="20" width="96" height="140" rx="8" fill={CREAM} stroke={NAVY} strokeWidth="5" />
        <text x="122" y="50" fontFamily={ANTON} fontSize="26" fill={c as string}>{n}</text>
        <text x="-198" y="-130" fontFamily={ANTON} fontSize="26" fill={c as string} transform="rotate(180)">{n}</text>
        <text x="160" y="118" textAnchor="middle" fontFamily={ANTON} fontSize="74" fill={c as string}>{t}</text>
      </g>
    ))}
    {/* fichas do leilao */}
    {[
      [38, 0, TEAL],
      [38, 1, CRIMSON],
      [282, 0, CRIMSON],
      [282, 1, TEAL],
      [282, 2, CRIMSON]
    ].map(([cx, n, c], i) => (
      <g key={i} className="rdbv-chip" style={{ animationDelay: `${(n as number) * 0.25}s` }}>
        <g transform={`translate(${cx} ${174 - (n as number) * 14})`} stroke={NAVY} strokeWidth="4">
          <path d="M-32 0 V10 A32 11 0 0 0 32 10 V0" fill={c as string} />
          <path d="M-14 9 V21 M14 9 V21" stroke={CREAM} strokeWidth="6" />
          <ellipse rx="32" ry="11" fill={c as string} />
          <ellipse rx="15" ry="4.5" fill={CREAM} stroke="none" />
        </g>
      </g>
    ))}
  </Svg>
);

const Tree: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`} stroke={NAVY} strokeWidth="4" strokeLinejoin="round">
    <rect x="-4" y="-6" width="8" height="10" fill={CRIMSON} />
    <path d="M0 -34 L14 -6 H-14 Z" fill={CREAM} />
  </g>
);

const ComTerra = () => (
  <Svg label="Com Terra">
    <g transform="translate(18 23.5) scale(0.88)">
      {/* tabuleiro 8 x 5, casas de 36 */}
      <rect x="16" y="10" width="288" height="180" fill={CREAM} stroke={CREAM} strokeWidth="6" />
      <path
        d="M52 10 V190 M88 10 V190 M124 10 V190 M160 10 V190 M196 10 V190 M232 10 V190 M268 10 V190 M16 46 H304 M16 82 H304 M16 118 H304 M16 154 H304"
        stroke={NAVY}
        strokeWidth="2"
        opacity="0.28"
      />
      {/* peca encaixada: L com furo, e a arvore passando por dentro */}
      <path d="M16 82 H88 V118 H124 V190 H16 Z M34 154 a18 18 0 1 0 36 0 a18 18 0 1 0 -36 0 Z" fill={TEAL} fillRule="evenodd" stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
      <Tree x={52} y={166} />
      <Tree x={286} y={130} />
      {/* a vaga e a peca descendo para o encaixe */}
      <path d="M124 82 H232 V118 H196 V154 H160 V118 H124 Z" fill="none" stroke={NAVY} strokeWidth="4" strokeDasharray="7 7" />
      <g className="rdbv-pin">
        <path d="M124 82 H232 V118 H196 V154 H160 V118 H124 Z M165 100 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0 Z" fill={CRIMSON} fillRule="evenodd" stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
      </g>
      <g className="rdbv-chip">
        <circle cx="250" cy="172" r="17" fill={NAVY} />
        <text x="250" y="179" textAnchor="middle" fontFamily={HEAVY} fontWeight={900} fontSize="19" fill={CREAM}>+2</text>
      </g>
    </g>
  </Svg>
);

const Adedanha = () => (
  <Svg label="Adedanha">
    {/* folha com as categorias */}
    <rect x="14" y="22" width="158" height="170" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    {[38, 66, 93, 120, 148].map((x) => (
      <rect key={x} x={x - 4} y="10" width="9" height="26" rx="4.5" fill={TEAL} stroke={NAVY} strokeWidth="3" />
    ))}
    {[54, 88, 122, 156].map((y, i) => (
      <g key={y}>
        <rect x="28" y={y} width="42" height="14" fill={NAVY} />
        <rect x="80" y={y} width={[74, 58, 66, 36][i]} height="14" fill={i === 1 ? CRIMSON : TEAL} />
      </g>
    ))}
    {/* placa de STOP */}
    <rect x="236" y="120" width="16" height="74" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <g className="rdbv-shake" style={{ transformOrigin: '244px 104px' }}>
      <polygon points="220,46 268,46 302,80 302,128 268,162 220,162 186,128 186,80" fill={CRIMSON} stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
      <polygon points="223,54 265,54 294,83 294,125 265,154 223,154 194,125 194,83" fill="none" stroke={CREAM} strokeWidth="4" strokeLinejoin="round" />
      <text x="244" y="119" textAnchor="middle" fontFamily={ANTON} fontSize="42" fill={CREAM}>STOP</text>
    </g>
    {/* a letra sorteada */}
    <g className="rdbv-q1">
      <rect x="146" y="10" width="62" height="62" fill={TEAL} stroke={NAVY} strokeWidth="5" />
      <g fontFamily={ANTON} fontSize="50" textAnchor="middle" fill={NAVY}>
        <text className="rdbv-cyc-a" x="177" y="60">P</text>
        <text className="rdbv-cyc-b" x="177" y="60">M</text>
        <text className="rdbv-cyc-c" x="177" y="60">A</text>
      </g>
    </g>
  </Svg>
);

const NaSuaFaixa = () => (
  <Svg label="Na Sua Faixa">
    <g transform="translate(16 19) scale(0.9)">
      {/* a regua do jogo: cada amigo cai num ponto da faixa */}
      <rect x="12" y="126" width="296" height="62" fill={CREAM} stroke={NAVY} strokeWidth="5" />
      <rect x="70" y="128.5" width="96" height="57" fill={TEAL} />
      <rect x="224" y="128.5" width="50" height="57" fill={CRIMSON} />
      {Array.from({ length: 19 }, (_, i) => (
        <path key={i} d={`M${25 + i * 15} 128 V${i % 3 === 1 ? 154 : 142}`} stroke={NAVY} strokeWidth={i % 3 === 1 ? 5 : 3} />
      ))}
      <path d="M26 172 H56 M83 172 H153 M180 172 H212 M235 172 H263 M284 172 H296" stroke={NAVY} strokeWidth="7" />
      {[
        [70, TEAL, 0],
        [152, CREAM, 0.5],
        [249, CRIMSON, 1]
      ].map(([x, c, d], i) => (
        <g key={i}>
          <ellipse className="rdbv-pin-shadow" cx={x as number} cy="126" rx="18" ry="5" fill={NAVY} style={{ animationDelay: `${d}s` }} />
          <g className="rdbv-pin" style={{ animationDelay: `${d}s` }}>
            <path d={`M${x} 126 L${(x as number) - 24} 92 A38 38 0 1 1 ${(x as number) + 24} 92 Z`} fill={c as string} stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
            <circle cx={x as number} cy="62" r="26" fill={CREAM} stroke={NAVY} strokeWidth="5" />
            <PieEye x={(x as number) - 9} y={58} s={0.75} />
            <PieEye x={(x as number) + 9} y={58} s={0.75} />
            <path d={`M${(x as number) - 10} 72 Q${x} ${[82, 70, 82][i]} ${(x as number) + 10} 72`} fill="none" stroke={NAVY} strokeWidth="4" strokeLinecap="round" />
          </g>
        </g>
      ))}
    </g>
  </Svg>
);

/** As letras emboladas no barbante, em cima; embaixo, a palavra esticada. */
const Desembola = () => (
  <Svg label="Desembola">
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {[[NAVY, 13], [CRIMSON, 7]].map(([c, w]) => (
        <path
          key={c}
          stroke={c as string}
          strokeWidth={w as number}
          d="M66 62 C92 8 150 18 138 62 S60 108 92 44 S214 4 204 58 S120 116 156 46 S268 22 250 70 S172 112 214 70 S300 60 296 104 S300 154 284 154"
        />
      ))}
    </g>
    {([['E', 84, 44, -22], ['M', 130, 76, 14], ['B', 166, 38, -9], ['O', 206, 78, 24], ['L', 244, 42, 12]] as const).map(([l, x, y, r], i) => (
      <g key={l} transform={`translate(${x} ${y}) rotate(${r})`}>
        <g className="rdbv-q1" style={{ animationDelay: `${i * 0.35}s` }}>
          <rect x="-19" y="-19" width="38" height="38" fill={CREAM} stroke={NAVY} strokeWidth="4" />
          <text y="12" textAnchor="middle" fontFamily={ANTON} fontSize="30" fill={NAVY}>{l}</text>
        </g>
      </g>
    ))}
    <path d="M14 154 H284" stroke={TEAL} strokeWidth="8" strokeLinecap="round" />
    {'DESEMBOLA'.split('').map((l, i) => (
      <g key={i}>
        <rect x={20 + i * 29} y="136" width="28" height="36" fill={i < 3 ? TEAL : CREAM} stroke={NAVY} strokeWidth="3" />
        <text x={34 + i * 29} y="164" textAnchor="middle" fontFamily={ANTON} fontSize="25" fill={NAVY}>{l}</text>
      </g>
    ))}
  </Svg>
);

const VIGNETTES: Partial<Record<GameId, React.FC>> = {
  'na-sua-faixa': NaSuaFaixa,
  desembola: Desembola,
  limite: Limite,
  duvido: Duvido,
  proibido: Proibido,
  nota: Nota,
  'tem-ou-nao-tem': TemOuNaoTem,
  'perguntas-e-verdades': PerguntasEVerdades,
  'mega-resenha': MegaResenha,
  'como-eu-pinto': ComoEuPinto,
  estadios: Estadios,
  pontinhos: Pontinhos,
  'quem-sou-eu': QuemSouEu,
  'onde-estou': OndeEstou,
  mimica: Mimica,
  repetente: Repetente,
  'respostas-sem-perguntas': Respostas,
  'com-terra': ComTerra,
  adedanha: Adedanha
};

/** Dado do "Sortear jogo surpresa". */
export const SurpriseArt: React.FC = () => (
  <div className="rdbv rdbv--vignette">
    <Svg label="Sortear jogo surpresa">
      <g className="rdbv-dice">
        <rect x="100" y="40" width="120" height="120" rx="16" fill={CREAM} stroke={NAVY} strokeWidth="6" />
        {[
          [130, 70],
          [190, 70],
          [160, 100],
          [130, 130],
          [190, 130]
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="11" fill={i === 2 ? CRIMSON : NAVY} />
        ))}
      </g>
      <text x="60" y="78" fontFamily={ANTON} fontSize="44" fill={TEAL} className="rdbv-q1">?</text>
      <text x="246" y="150" fontFamily={ANTON} fontSize="44" fill={CRIMSON} className="rdbv-q2">?</text>
    </Svg>
  </div>
);

export const GameCardArt: React.FC<{ gameId: GameId }> = ({ gameId }) => {
  const Vignette = VIGNETTES[gameId];
  if (!Vignette) return null;
  return (
    <div className={`rdbv rdbv--vignette rdbv--${gameId}`}>
      <Vignette />
    </div>
  );
};

/* ---- Modos de conexao da sala (mesma linguagem das vinhetas dos jogos) ---- */

const Phone: React.FC<{ x: number; y: number; color: string; delay: number; h?: number }> = ({ x, y, color, delay, h = 74 }) => (
  <g>
    <rect x={x} y={y} width="42" height={h} rx="7" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <rect className="rdbv-screen" style={{ animationDelay: `${delay}s` }} x={x + 7} y={y + 10} width="28" height={h - 26} rx="2" fill={color} />
    <circle cx={x + 21} cy={y + h - 8} r="3" fill={NAVY} />
  </g>
);

const ModeLocal = () => (
  <Svg label="Uma tela só">
    <rect x="40" y="2" width="240" height="126" rx="8" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <rect x="52" y="14" width="216" height="102" rx="3" fill={TEAL} />
    <path className="rdbv-pulse" d="M142 34 L190 62 L142 90 Z" fill={CREAM} stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
    {[74, 160, 246].map((cx, i) => (
      <g key={cx} className="rdbv-q1" style={{ animationDelay: `${i * 0.5}s` }}>
        <path d={`M${cx - 38} 202 V196 a38 28 0 0 1 76 0 V202 Z`} fill={i === 1 ? CRIMSON : TEAL} stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
        <circle cx={cx} cy="142" r="29" fill={CREAM} stroke={NAVY} strokeWidth="5" />
        <PieEye x={cx - 10} y={138} s={0.8} />
        <PieEye x={cx + 10} y={138} s={0.8} />
        <path d={`M${cx - 12} 153 Q${cx} 167 ${cx + 12} 153 Z`} fill={i === 1 ? NAVY : CRIMSON} stroke={NAVY} strokeWidth="4" strokeLinejoin="round" />
      </g>
    ))}
  </Svg>
);

const ModeHost = () => (
  <Svg label="TV + celulares">
    <rect x="16" y="26" width="168" height="108" rx="8" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <rect x="28" y="38" width="144" height="84" rx="3" fill={NAVY} />
    {/* QR na TV */}
    <g fill={CREAM}>
      <rect x="72" y="52" width="20" height="20" />
      <rect x="108" y="52" width="20" height="20" />
      <rect x="72" y="88" width="20" height="20" />
      <rect x="98" y="78" width="8" height="8" />
      <rect x="112" y="92" width="8" height="8" />
      <rect x="120" y="80" width="8" height="8" />
    </g>
    <g fill={NAVY}>
      <rect x="78" y="58" width="8" height="8" />
      <rect x="114" y="58" width="8" height="8" />
      <rect x="78" y="94" width="8" height="8" />
    </g>
    <rect x="90" y="134" width="20" height="14" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <path d="M62 150 H138" stroke={CREAM} strokeWidth="7" strokeLinecap="round" />
    <g fill="none" stroke={TEAL} strokeWidth="5" strokeLinecap="round" strokeDasharray="2 13">
      <path className="rdbv-route" d="M218 66 H190" />
      <path className="rdbv-route" d="M270 150 C240 150 220 110 190 100" />
    </g>
    <Phone x={222} y={22} color={TEAL} delay={0} />
    <Phone x={268} y={112} color={CRIMSON} delay={0.5} />
  </Svg>
);

const ModeMulti = () => (
  <Svg label="Só celulares">
    <g fill="none" stroke={TEAL} strokeWidth="5" strokeLinecap="round" strokeDasharray="2 13">
      <path className="rdbv-route" d="M72 100 H112" />
      <path className="rdbv-route" d="M148 100 H188" />
      <path className="rdbv-route" d="M224 100 H264" />
    </g>
    <Phone x={18} y={58} color={TEAL} delay={0} h={86} />
    <Phone x={102} y={58} color={CRIMSON} delay={0.4} h={86} />
    <Phone x={186} y={58} color={TEAL} delay={0.8} h={86} />
    <Phone x={270} y={58} color={CRIMSON} delay={1.2} h={86} />
    {/* coroa do anfitriao no primeiro celular */}
    <path className="rdbv-q1" d="M22 46 L26 24 L36 36 L44 20 L52 36 L62 24 L66 46 Z" fill="#FFC93C" stroke={NAVY} strokeWidth="4" strokeLinejoin="round" transform="translate(-5 0)" />
  </Svg>
);

/** Contra a IA: o robo segura as cartas e olha para os lados. */
const ModeIa = () => (
  <Svg label="Contra IA">
    <path d="M86 204 V190 a74 34 0 0 1 148 0 V204 Z" fill={TEAL} stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
    <path d="M160 40 V18" stroke={CREAM} strokeWidth="7" />
    <circle className="rdbv-pulse" cx="160" cy="13" r="10" fill={CRIMSON} />
    <rect x="66" y="78" width="24" height="44" rx="6" fill={TEAL} stroke={NAVY} strokeWidth="5" />
    <rect x="230" y="78" width="24" height="44" rx="6" fill={TEAL} stroke={NAVY} strokeWidth="5" />
    <rect x="82" y="36" width="156" height="124" rx="18" fill={CREAM} stroke={NAVY} strokeWidth="5" />
    <rect x="98" y="52" width="124" height="58" rx="10" fill={NAVY} />
    <g className="rdbv-eyes" fill={TEAL}>
      <ellipse cx="132" cy="81" rx="12" ry="17" />
      <ellipse cx="188" cy="81" rx="12" ry="17" />
      <path d="M132 83 L148 68 V88 Z M188 83 L204 68 V88 Z" fill={NAVY} />
    </g>
    <path d="M118 124 H202 V130 a14 14 0 0 1 -14 14 H132 a14 14 0 0 1 -14 -14 Z" fill={CRIMSON} stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
    <path d="M139 125 V143 M160 125 V143 M181 125 V143" stroke={NAVY} strokeWidth="4" />
    {[-1, 1].map((lado) => (
      <g key={lado} className="rdbv-card" style={{ animationDelay: lado === 1 ? '-2.2s' : '0s' }}>
        <g transform={`translate(${160 + lado * 112} 160) rotate(${lado * 10})`}>
          <rect x="-26" y="-36" width="52" height="72" rx="6" fill={CREAM} stroke={NAVY} strokeWidth="5" />
          <text y="18" textAnchor="middle" fontFamily={ANTON} fontSize="48" fill={lado === 1 ? CRIMSON : TEAL}>{lado === 1 ? '!' : '?'}</text>
        </g>
      </g>
    ))}
  </Svg>
);

export const ModeArt: React.FC<{ mode: 'local' | 'host' | 'multi' | 'ia' }> = ({ mode }) => (
  <div className={`rdbv rdbv--vignette rdbv--mode-${mode}`}>
    {mode === 'local' ? <ModeLocal /> : mode === 'host' ? <ModeHost /> : mode === 'ia' ? <ModeIa /> : <ModeMulti />}
  </div>
);

/** Tela de vitoria: taca com raios girando e estrelas estourando (aqui ha o que comemorar). */
export const WinnerArt: React.FC = () => (
  <svg className="rdbv-svg" viewBox="0 0 320 200" role="img" aria-label="Troféu" preserveAspectRatio="xMidYMid meet">
    <g className="rdbv-win-rays" style={{ transformOrigin: '160px 96px' }}>
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M160 96 L152 -40 L168 -40 Z" fill={i % 2 ? TEAL : CRIMSON} opacity="0.55" transform={`rotate(${i * 30} 160 96)`} />
      ))}
    </g>
    <circle cx="160" cy="96" r="62" fill={NAVY} />
    <g className="rdbv-win-cup" style={{ transformOrigin: '160px 180px' }}>
      <path d="M118 44 H202 V86 a42 42 0 0 1 -84 0 Z" fill="#FFC93C" stroke={NAVY} strokeWidth="5" strokeLinejoin="round" />
      <path d="M118 56 H98 V70 a22 22 0 0 0 24 22 M202 56 H222 V70 a22 22 0 0 1 -24 22" fill="none" stroke={NAVY} strokeWidth="11" strokeLinecap="round" />
      <path d="M118 56 H98 V70 a22 22 0 0 0 24 22 M202 56 H222 V70 a22 22 0 0 1 -24 22" fill="none" stroke="#FFC93C" strokeWidth="5" strokeLinecap="round" />
      <rect x="150" y="124" width="20" height="26" fill="#FFC93C" stroke={NAVY} strokeWidth="5" />
      <rect x="124" y="148" width="72" height="20" rx="3" fill={CREAM} stroke={NAVY} strokeWidth="5" />
      <path d="M160 58 L166 74 L183 75 L170 86 L174 103 L160 94 L146 103 L150 86 L137 75 L154 74 Z" fill={CRIMSON} />
    </g>
    {[
      [58, 44, TEAL, 0],
      [262, 52, CRIMSON, 0.5],
      [44, 140, CRIMSON, 1],
      [276, 146, TEAL, 1.5]
    ].map(([x, y, c, d], i) => (
      <g key={i} transform={`translate(${x} ${y})`}>
        <path className="rdbv-dot" style={{ animationDelay: `${d}s` }} d="M0 -14 L4 -4 L14 0 L4 4 L0 14 L-4 4 L-14 0 L-4 -4 Z" fill={c as string} />
      </g>
    ))}
  </svg>
);
