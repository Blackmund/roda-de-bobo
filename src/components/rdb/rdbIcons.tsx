import React from 'react';

/**
 * ART-04: kit de icones proprio do Roda de Bobo.
 * Traco grosso (3 em grade 24), pontas e cantos retos, 2 cores: a cor do texto (`currentColor`) e um destaque
 * (`--rdb-accent`, crimson por padrao). Os nomes e as props (`size`, `className`...) seguem o lucide-react, entao a
 * troca e so mudar o import.
 */
export interface RdbIconProps extends Omit<React.SVGProps<SVGSVGElement>, 'ref'> {
  size?: number | string;
}

const ACCENT = 'var(--rdb-accent, #FF1E56)';

const Base: React.FC<RdbIconProps & { children: React.ReactNode }> = ({ size = 24, children, strokeWidth = 3, ...rest }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="square"
    strokeLinejoin="miter"
    aria-hidden="true"
    focusable="false"
    {...rest}
  >
    {children}
  </svg>
);

const A: React.FC<Omit<React.SVGProps<SVGPathElement>, 'ref'>> = (props) => (
  <path stroke={ACCENT} fill="none" {...props} />
);

export const ArrowLeft: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M20 12H6" />
    <A d="M12 5L5 12L12 19" />
  </Base>
);

export const X: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M5 5L19 19" />
    <path d="M19 5L5 19" />
  </Base>
);

export const Check: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <A d="M4 12L10 18L20 6" />
  </Base>
);

export const ChevronDown: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M5 9L12 16L19 9" />
  </Base>
);

export const RotateCcw: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M5.5 9A8 8 0 1 1 4 14" />
    <A d="M4 3V9H10" />
  </Base>
);

export const Volume2: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M4 9H8L13 5V19L8 15H4Z" />
    <A d="M17 9A4 4 0 0 1 17 15" />
    <A d="M20 6A8 8 0 0 1 20 18" />
  </Base>
);

export const VolumeX: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M4 9H8L13 5V19L8 15H4Z" />
    <A d="M17 9L22 15" />
    <A d="M22 9L17 15" />
  </Base>
);

export const QrCode: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M3 3H10V10H3Z" />
    <path d="M14 3H21V10H14Z" />
    <path d="M3 14H10V21H3Z" />
    <A d="M14 14H17V17H14Z" />
    <A d="M20 20H21V21H20Z" />
  </Base>
);

export const History: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M5 8A8.5 8.5 0 1 1 3.5 13" />
    <path d="M4 3V8H9" />
    <A d="M12 8V12.5H16" />
  </Base>
);

export const Trophy: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M7 3H17V9A5 5 0 0 1 7 9Z" fill="currentColor" />
    <path d="M6 5H2.5V6A4 4 0 0 0 6 10M18 5H21.5V6A4 4 0 0 1 18 10" strokeWidth={2.5} />
    <A d="M12 15V18" />
    <path d="M7 21H17" />
  </Base>
);

export const Settings: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M12 1.5V5M12 19V22.5M1.5 12H5M19 12H22.5M4.6 4.6L7 7M17 17L19.4 19.4M4.6 19.4L7 17M17 7L19.4 4.6" strokeWidth={4.5} strokeLinecap="butt" />
    <circle cx="12" cy="12" r="6" strokeWidth={4} />
    <circle cx="12" cy="12" r="1.7" fill={ACCENT} stroke="none" />
  </Base>
);

export const Copy: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M9 9H20V20H9Z" />
    <A d="M5 15V4H16" />
  </Base>
);

export const Sparkles: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M10 4L12 10L18 12L12 14L10 20L8 14L2 12L8 10Z" />
    <A d="M19 3V7" />
    <A d="M17 5H21" />
  </Base>
);

export const Tv: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M3 8H21V20H3Z" />
    <A d="M7.5 2.5L12 7L16.5 2.5" />
    <A d="M17 12V16" />
  </Base>
);

export const Smartphone: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M7 2H17V22H7Z" />
    <A d="M11 18H13" />
  </Base>
);

export const KeyRound: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <circle cx="7.5" cy="16.5" r="4.5" />
    <A d="M11 13L20 4" />
    <A d="M16 8L19.5 11.5" />
  </Base>
);

export const Swords: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M4 4L14 14" />
    <path d="M4 4H9M4 4V9" />
    <A d="M20 4L10 14" />
    <A d="M20 4H15M20 4V9" />
    <path d="M6 18L4 20" />
    <A d="M18 18L20 20" />
  </Base>
);

export const Users: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <circle cx="9" cy="7" r="3.5" />
    <path d="M2.5 21V19A5 5 0 0 1 7.5 14.5H10.5A5 5 0 0 1 15.5 19V21" />
    <A d="M16.5 3.8A3.5 3.5 0 0 1 16.5 10.2" />
    <A d="M18.5 14.8A5 5 0 0 1 21.5 19V21" />
  </Base>
);

export const Menu: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M4 6H20" />
    <A d="M4 12H20" />
    <path d="M4 18H20" />
  </Base>
);

export const ChevronLeft: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M15 5L8 12L15 19" />
  </Base>
);

export const ChevronRight: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M9 5L16 12L9 19" />
  </Base>
);

export const Dice: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M3.5 3.5H20.5V20.5H3.5Z" />
    <g fill={ACCENT} stroke="none">
      <circle cx="8.5" cy="8.5" r="1.7" />
      <circle cx="15.5" cy="8.5" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="8.5" cy="15.5" r="1.7" />
      <circle cx="15.5" cy="15.5" r="1.7" />
    </g>
  </Base>
);

export const ArrowRight: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M4 12H18" />
    <A d="M12 5L19 12L12 19" />
  </Base>
);

export const Lock: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M5 11H19V21H5Z" />
    <path d="M8 10V7A4 4 0 0 1 16 7V10" />
    <A d="M12 15V17" />
  </Base>
);

export const Bell: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M4 17H20L18 14V9A6 6 0 0 0 6 9V14Z" />
    <A d="M10.5 21H13.5" />
  </Base>
);

export const Burst: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M12 2L14.5 7L20 4.5L18 10L22.5 12L18 14L20 19.5L14.5 17L12 22L9.5 17L4 19.5L6 14L1.5 12L6 10L4 4.5L9.5 7Z" strokeWidth={2.5} />
    <A d="M12 12V12.01" />
  </Base>
);

export const Pencil: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M4 20V16L15 5L19 9L8 20Z" />
    <A d="M13 21H21" />
  </Base>
);

export const Alert: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3L22 20.5H2Z" />
    <A d="M12 10V13" />
    <A d="M12 17V17.01" />
  </Base>
);

export const Coin: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9.5" />
    <A d="M15 8.5H10.5V12H13.5V15.5H9" strokeLinejoin="round" />
  </Base>
);

export const Siren: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M6 17V13A6 6 0 0 1 18 13V17" />
    <path d="M3.5 20.5H20.5" />
    <A d="M12 2V3.5M4 5L5 6M20 5L19 6" />
    <A d="M12 12V16" />
  </Base>
);

export const Eye: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M2 12C5 6.5 8.5 5 12 5S19 6.5 22 12C19 17.5 15.5 19 12 19S5 17.5 2 12Z" strokeWidth={2.5} />
    <circle cx="12" cy="12" r="3" fill={ACCENT} stroke="none" />
  </Base>
);

export const EyeOff: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M2 12C5 6.5 8.5 5 12 5S19 6.5 22 12C19 17.5 15.5 19 12 19S5 17.5 2 12Z" strokeWidth={2.5} />
    <A d="M4 20L20 4" />
  </Base>
);

export const Megaphone: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M3 9H8L18 4V18L8 14H3Z" />
    <path d="M7 15V20H10" />
    <A d="M22 9V13" />
  </Base>
);

export const Flag: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M5 22V3" />
    <path d="M5 4H20L16 9L20 14H5" fill={ACCENT} />
  </Base>
);

export const Flame: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M12 2C13 7 19 9 19 15A7 7 0 0 1 5 15C5 12 7 11 7.5 8L10 10C11.5 8 12 5 12 2Z" />
    <A d="M12 15V18" />
  </Base>
);

export const List: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M5 4H19V21H5Z" />
    <path d="M9 2.5H15" strokeWidth={4} />
    <A d="M9 10H15M9 15H13" />
  </Base>
);

export const Mask: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M4 4H20V12A8 8 0 0 1 4 12Z" />
    <path d="M8 9H9M15 9H16" />
    <A d="M9 14Q12 17 15 14" />
  </Base>
);

export const MapPin: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M12 22C7 16 4.5 13 4.5 9.5A7.5 7.5 0 0 1 19.5 9.5C19.5 13 17 16 12 22Z" />
    <circle cx="12" cy="9.5" r="2.5" fill={ACCENT} stroke="none" />
  </Base>
);

export const IdCard: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M2.5 5H21.5V19H2.5Z" />
    <circle cx="8.5" cy="10.5" r="1.5" />
    <path d="M6.5 15.5H10.5" />
    <A d="M15 10H17.5M15 14.5H17.5" />
  </Base>
);

export const Question: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M7 8A5 5 0 1 1 13.5 12.7C12.5 13.2 12 13.8 12 15.5" />
    <A d="M12 20.5V20.51" strokeWidth={3.5} />
  </Base>
);

export const Bolt: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M13 2L5 13.5H11L10 22L19 10H13Z" fill={ACCENT} strokeWidth={2.5} />
  </Base>
);

export const Target: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9.5" />
    <circle cx="12" cy="12" r="4.5" fill={ACCENT} stroke="none" />
  </Base>
);

export const Vibrate: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M8 3H16V21H8Z" />
    <A d="M3.5 8V16M20.5 8V16" />
  </Base>
);

export const Crown: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M3 17V6L8 11L12 4L16 11L21 6V17Z" />
    <A d="M4 21H20" />
  </Base>
);

export const Phone: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M4 4H8.5L10.5 9L8 11A12 12 0 0 0 13 16L15 13.5L20 15.5V20H18A14 14 0 0 1 4 6Z" strokeWidth={2.5} />
    <A d="M15 4A5 5 0 0 1 20 9" />
  </Base>
);

export const Pause: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M8 5V19" strokeWidth={5} />
    <path d="M16 5V19" strokeWidth={5} />
  </Base>
);

export const Play: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M7 4L19 12L7 20Z" fill="currentColor" strokeWidth={2.5} />
  </Base>
);

export const Globe: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9.5" />
    <A d="M2.5 12H21.5M12 2.5C7 8 7 16 12 21.5M12 2.5C17 8 17 16 12 21.5" strokeWidth={2} />
  </Base>
);

export const Ball: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9.5" />
    <path d="M12 7.2L16.6 10.5L14.8 15.9H9.2L7.4 10.5Z" fill={ACCENT} stroke="none" />
    <path d="M8.6 2.6H15.4L12 5.6ZM21.6 9.2L20.2 15.6L18 11.6ZM17.8 20L12.6 21.8L15.6 18ZM6.2 20L11.4 21.8L8.4 18ZM2.4 9.2L3.8 15.6L6 11.6Z" fill="currentColor" stroke="none" />
  </Base>
);

export const Film: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M3 10H21V20.5H3Z" />
    <path d="M3 9L20 4" strokeWidth={4} />
    <A d="M8 15.2H16" />
  </Base>
);

export const Music: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M9 17.5V4.5L19.5 2.8V15.5" />
    <circle cx="6.2" cy="18" r="3.4" fill={ACCENT} stroke="none" />
    <circle cx="16.7" cy="16.2" r="3.4" fill={ACCENT} stroke="none" />
  </Base>
);

export const Burger: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M3.5 9.5A8.5 6.5 0 0 1 20.5 9.5Z" />
    <A d="M3 13.8H21" />
    <path d="M3.5 18H20.5V20.5H3.5Z" />
  </Base>
);

export const Paw: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M12 10.5C15.8 10.5 19.6 15.4 19 19C18.4 22.8 14.5 21.2 12 21.2S5.6 22.8 5 19C4.4 15.4 8.2 10.5 12 10.5Z" fill="currentColor" stroke="none" />
    <circle cx="3.4" cy="10.8" r="2.4" fill={ACCENT} stroke="none" />
    <circle cx="8.6" cy="5" r="2.7" fill={ACCENT} stroke="none" />
    <circle cx="15.4" cy="5" r="2.7" fill={ACCENT} stroke="none" />
    <circle cx="20.6" cy="10.8" r="2.4" fill={ACCENT} stroke="none" />
  </Base>
);

export const Gamepad: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M2.5 7H21.5V18H2.5Z" />
    <path d="M8 10V15M5.5 12.5H10.5" strokeWidth={2.2} />
    <circle cx="16.5" cy="12.5" r="2" fill={ACCENT} stroke="none" />
  </Base>
);

export const Mug: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M4 9H16V20.5H4Z" />
    <path d="M16 11.5H20.5V17H16" />
    <A d="M7.5 2.5V5M12.5 2.5V5" />
  </Base>
);

export const Star: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M12 2.8L14.8 9L21.5 9.7L16.5 14.2L18 20.8L12 17.3L6 20.8L7.5 14.2L2.5 9.7L9.2 9Z" fill={ACCENT} strokeWidth={2.2} />
  </Base>
);

export const Chart: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M3 21H21" />
    <path d="M6 16V13M18 16V9" strokeWidth={4} />
    <A d="M12 16V5" strokeWidth={4} />
  </Base>
);

export const Clock: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="13" r="8.5" />
    <path d="M9.5 2H14.5" />
    <A d="M12 9V13.5H15" />
  </Base>
);

export const Bulb: React.FC<RdbIconProps> = (p) => (
  <Base {...p}>
    <path d="M9 17V15.2A7 7 0 1 1 15 15.2V17Z" />
    <A d="M9.5 21.5H14.5" />
  </Base>
);

/** Todos os icones do kit, por nome (para a pagina de prova e para `<RdbIcon name=...>`). */
export const RDB_ICONS = {
  'arrow-left': ArrowLeft,
  x: X,
  check: Check,
  'chevron-down': ChevronDown,
  'rotate-ccw': RotateCcw,
  'volume-2': Volume2,
  'volume-x': VolumeX,
  'qr-code': QrCode,
  history: History,
  trophy: Trophy,
  settings: Settings,
  copy: Copy,
  sparkles: Sparkles,
  tv: Tv,
  smartphone: Smartphone,
  'key-round': KeyRound,
  swords: Swords,
  users: Users,
  menu: Menu,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  dice: Dice,
  'arrow-right': ArrowRight,
  lock: Lock,
  bell: Bell,
  burst: Burst,
  pencil: Pencil,
  alert: Alert,
  coin: Coin,
  siren: Siren,
  eye: Eye,
  'eye-off': EyeOff,
  megaphone: Megaphone,
  flag: Flag,
  flame: Flame,
  list: List,
  mask: Mask,
  'map-pin': MapPin,
  'id-card': IdCard,
  question: Question,
  bolt: Bolt,
  target: Target,
  vibrate: Vibrate,
  crown: Crown,
  phone: Phone,
  pause: Pause,
  play: Play,
  globe: Globe,
  ball: Ball,
  film: Film,
  music: Music,
  burger: Burger,
  paw: Paw,
  gamepad: Gamepad,
  mug: Mug,
  star: Star,
  chart: Chart,
  clock: Clock,
  bulb: Bulb
} as const;

export type RdbIconName = keyof typeof RDB_ICONS;

export const RdbIcon: React.FC<RdbIconProps & { name: RdbIconName }> = ({ name, ...rest }) => {
  const Icon = RDB_ICONS[name];
  return <Icon {...rest} />;
};

/** Icone + texto na mesma linha. O destaque segue a cor do texto, para ler bem em botao cheio. */
export const IconText: React.FC<{ icon: RdbIconName; after?: boolean; children?: React.ReactNode }> = ({ icon, after, children }) => {
  const mark = <RdbIcon name={icon} size="1.25em" className="shrink-0" style={{ ['--rdb-accent' as string]: 'currentColor' }} />;
  return (
    <span className="inline-flex max-w-full items-center justify-center gap-[0.45em] align-middle">
      {!after && mark}
      <span className="min-w-0">{children}</span>
      {after && mark}
    </span>
  );
};
