import type { ArrangeId, CardShape, CollectionMode, Crop, CutId, EdgeId, FilterId, FontId, FormatId, LayoutId, Look, MarkId, MixStyle, PatternId, Size, StickerId, StickId, StrokeId, ThemeId } from './types';

export const FORMATS: { id: FormatId; name: string; ratio: number }[] = [
  { id: 'p45', name: 'Portrait 4:5', ratio: 4 / 5 },
  { id: 'p34', name: 'Portrait 3:4', ratio: 3 / 4 },
  { id: 'sq', name: 'Square', ratio: 1 },
  { id: 'land', name: 'Landscape', ratio: 1080 / 566 },
  { id: 'story', name: 'Story / Reel', ratio: 9 / 16 },
  { id: 'cover', name: 'Reel cover', ratio: 420 / 654 },
  { id: 'prof', name: 'Profile circle', ratio: 1 },
  { id: 'orig', name: 'Uncropped', ratio: 0 },
];
export const LAYOUTS: [LayoutId, string][] = [['classic', 'Classic'], ['bleed', 'Full picture'], ['frame', 'Heritage'], ['air', 'Air mail'], ['modern', 'Modern']];
export const EDGES: [EdgeId, string][] = [['perf', 'Perforated'], ['fine', 'Fine teeth'], ['scallop', 'Scalloped'], ['cut', 'Straight cut'], ['round', 'Oval']];
export const FILTERS: [FilterId, string][] = [['none', 'Original'], ['vintage', 'Faded print'], ['mono', 'Black & white'], ['ink', 'One ink'], ['engrave', 'Engraved'], ['dots', 'Halftone']];
export const THEMES: [ThemeId, string][] = [['ruled', 'Ruled notebook'], ['pink', 'Pink diary'], ['kraft', 'Kraft album'], ['graph', 'Graph paper'], ['night', 'Night album'], ['sky', 'Inland letter'],
  ['crumple', 'Crumpled'], ['torn', 'Torn paper'], ['cork', 'Cork board'], ['picnic', 'Picnic cloth'], ['music', 'Music sheet'], ['map', 'Trail map'], ['lights', 'Festival lights'], ['slate', 'Black card'], ['teak', 'Teak table']];
/** Pages that take their colours from the photos. */
export const MATCHED: [ThemeId, string][] = [['opposite', 'Opposite'], ['deep', 'Deep tone'], ['dusk', 'Dusk glow'], ['tint', 'Soft tint'], ['mount', 'Quiet grey']];
export const ARRANGES: [ArrangeId, string][] = [['scrap', 'Scrapbook'], ['feature', 'One big stamp'], ['mosaic', 'Mosaic'], ['rows', 'Neat rows'], ['pile', 'Loose pile']];
export const COLLECTIONS: [CollectionMode, string][] = [['stock', 'Stock book'], ['album', 'Album page'], ['sheet', 'Mint sheet'], ['wall', 'Plain wall']];
export const STICKERS: [StickerId, string][] = [['heart', 'Heart'], ['star', 'Star'], ['flower', 'Flower'], ['smile', 'Smiley'], ['bolt', 'Bolt'], ['arrow', 'Arrow'], ['squiggle', 'Squiggle'], ['mark', 'Postmark']];
export const MIXES: [MixStyle, string][] = [['torn', 'Torn paper'], ['pop', 'Pop print'], ['zine', 'Zine'], ['paint', 'Paint box'], ['letters', 'Old letters']];
export const CUTS: [CutId, string][] = [['torn', 'Torn'], ['cut', 'Cut out'], ['circle', 'Circle'], ['strips', 'Strips']];
export const PATTERNS: [PatternId, string][] = [['plain', 'Plain'], ['news', 'Newsprint'], ['grid', 'Squared'], ['ruled', 'Ruled'], ['music', 'Music'], ['stripes', 'Stripes'], ['spots', 'Spots']];
export const STROKES: [StrokeId, string][] = [['brush', 'Brush stroke'], ['blob', 'Blob'], ['wash', 'Watercolour'], ['splash', 'Splashes']];
export const MARKS: [MarkId, string][] = [['ring', 'Ring'], ['scribble', 'Scribble'], ['arrow', 'Arrow'], ['crosses', 'Crosses'], ['rays', 'Rays'], ['lines', 'Lines']];

/** Colours carry names so that swatches can be read out. */
export const INKS: [string, string][] = [['#a3142a', 'Crimson'], ['#d8452b', 'Vermilion'], ['#b36a00', 'Ochre'], ['#1c5b3f', 'Bottle green'], ['#0d6c74', 'Teal'], ['#1d3f94', 'Blue'], ['#5a2a7a', 'Violet'], ['#26222b', 'Black']];
export const PAPERS: [string, string][] = [['#ffffff', 'White'], ['#fbf3df', 'Cream'], ['#fbe3e6', 'Pink'], ['#dff0f6', 'Sky'], ['#e9f2dc', 'Mint'], ['#26222b', 'Black']];
export const WALLS: [string, string][] = [['#d7262e', 'Post-box red'], ['#ffffff', 'White'], ['#26222b', 'Black'], ['#1d3f94', 'Blue'], ['#ffc42e', 'Yellow'], ['#ffb3c7', 'Pink'], ['#0d6c74', 'Teal'], ['#c69a68', 'Kraft']];
export const PENS: Record<ThemeId, string> = { ruled: '#1d3f94', pink: '#a3143f', kraft: '#3a2113', graph: '#1d3f94', night: '#ffe9b0', sky: '#123f7a', crumple: '#3a2113', torn: '#1d3f94', cork: '#26130a', picnic: '#7a1230', music: '#26222b', map: '#3a2113', lights: '#ffe9b0', slate: '#ffffff', teak: '#ffe9b0', opposite: '#ffe9b0', deep: '#ffe9b0', dusk: '#ffe9b0', tint: '#26222b', mount: '#26222b' };
export const DARK_PAGES: ThemeId[] = ['night', 'lights', 'slate', 'teak', 'opposite', 'deep', 'dusk'];
export const PEN_COLOURS: [string, string][] = [['#1d3f94', 'Blue'], ['#a3143f', 'Rose'], ['#d7262e', 'Red'], ['#1c5b3f', 'Green'], ['#3a2113', 'Brown'], ['#26222b', 'Black'], ['#ffe9b0', 'Cream'], ['#ffffff', 'White']];

export const FONTS: Record<FontId, string> = { rozha: '"Rozha One"', yatra: '"Yatra One"', oswald: 'Oswald', type: '"Special Elite"', caveat: 'Caveat', kalam: 'Kalam', gochi: '"Gochi Hand"', scrawl: 'Scrawl' };
export const FONT_NAMES: [FontId, string][] = [['rozha', 'Heavy serif'], ['yatra', 'Signboard'], ['oswald', 'Condensed'], ['type', 'Typewriter'], ['caveat', 'Quick pen'], ['kalam', 'School pen'], ['gochi', 'Marker'], ['scrawl', 'Scrawl']];
export const STICKS: [StickId, string][] = [['none', 'Glue only'], ['tape', 'Washi tape'], ['corners', 'Photo corners']];
export const font = (id: FontId, px: number) => `${px}px ${FONTS[id] ?? FONTS.rozha}, Georgia, serif`;

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const DEFAULT_CROP: Crop = { zoom: 1, x: 0, y: 0, quarterTurns: 0, angle: 0, flip: false };
/** The shapes of a postcard, as whole numbers so that files come out exact. */
export const CARDS: { id: CardShape; name: string; ratio: number; sides: [number, number] }[] = ([['story', 'Story 9:16', 9, 16], ['p34', 'Portrait 3:4', 3, 4], ['sq', 'Square 1:1', 1, 1], ['l43', 'Landscape 4:3', 4, 3], ['l32', 'Wide 3:2', 3, 2]] as const).map(([id, name, a, b]) => ({ id, name, ratio: a / b, sides: [a, b] }));
const cardOf = (id: CardShape) => CARDS.find((c) => c.id === id) ?? CARDS[1]!;
export const cardRatio = (id: CardShape) => cardOf(id).ratio;
export const cardSides = (id: CardShape) => cardOf(id).sides;
/** Until it is moved, a tall photo shows its upper part on the postcard, because that is where faces are. */
export const cardCrop = (p: Size & { card?: Crop }): Crop => p.card ?? (p.height > p.width ? { ...DEFAULT_CROP, y: 0.4 } : DEFAULT_CROP);
export const DEFAULT_LOOK: Look = {
  format: 'p45', layout: 'classic', edge: 'perf', paper: '#ffffff', ink: '#a3142a', filter: 'none',
  light: 0, contrast: 0, saturation: 0, sharpness: 0,
  showName: false, showValue: false, showCaption: false, country: 'POST', value: '5', caption: '', font: 'rozha', postmark: false, place: '', date: '',
};

export const uncropped = (width: number, height: number) => clamp(width / height, 0.4, 2.5);

/** Width divided by height of a finished stamp. */
export function aspect(look: Pick<Look, 'format'>, crop: Pick<Crop, 'quarterTurns'>, photo: Size): number {
  const f = FORMATS.find((f) => f.id === look.format) ?? FORMATS[0]!;
  if (f.ratio) return f.ratio;
  return crop.quarterTurns % 2 ? uncropped(photo.height, photo.width) : uncropped(photo.width, photo.height);
}
/** Ratio of a page. Pages have no photo, so "Uncropped" means the default portrait. */
export const pageRatio = (id: FormatId) => FORMATS.find((f) => f.id === id)?.ratio || 4 / 5;
export const sizeAt = (width: number, ratio: number): Size => ({ width: Math.round(width), height: Math.round(width / ratio) });
