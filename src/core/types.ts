export type FormatId = 'p34' | 'p45' | 'sq' | 'land' | 'story' | 'cover' | 'prof' | 'orig';
export type CardShape = 'story' | 'p34' | 'sq' | 'l43' | 'l32';
export type LayoutId = 'classic' | 'bleed' | 'frame' | 'air' | 'modern';
export type EdgeId = 'perf' | 'fine' | 'scallop' | 'cut' | 'round';
export type FilterId = 'none' | 'vintage' | 'mono' | 'ink' | 'engrave' | 'dots';
export type FontId = 'rozha' | 'yatra' | 'oswald' | 'type' | 'caveat' | 'kalam' | 'gochi' | 'scrawl';
export type ThemeId = 'ruled' | 'pink' | 'kraft' | 'graph' | 'night' | 'sky' | 'crumple' | 'torn' | 'cork' | 'picnic' | 'music' | 'map' | 'lights' | 'slate' | 'teak' | 'opposite' | 'deep' | 'dusk' | 'tint' | 'mount';
/** How the stamps are arranged when the app does it. */
export type ArrangeId = 'scrap' | 'feature' | 'mosaic' | 'rows' | 'pile';
export type StickerId = 'heart' | 'star' | 'flower' | 'smile' | 'bolt' | 'arrow' | 'squiggle' | 'mark';
export type StickId = 'tape' | 'corners' | 'none';
export type CollectionMode = 'stock' | 'album' | 'sheet' | 'wall';
export type FileType = 'png' | 'jpg' | 'webp';
export type SizeId = '1080' | '1440' | '2160' | 'max';

export interface Look {
  format: FormatId; layout: LayoutId; edge: EdgeId; paper: string; ink: string; filter: FilterId;
  light: number; contrast: number; saturation: number; sharpness: number;
  showName: boolean; showValue: boolean; showCaption: boolean; country: string; value: string; caption: string; font: FontId;
  postmark: boolean; place: string; date: string;
}
export interface Crop {
  zoom: number;                 // 1 to 4
  x: number; y: number;         // -1 to 1, a share of the available slack
  quarterTurns: 0 | 1 | 2 | 3;
  angle: number;                // -20 to 20 degrees
  flip: boolean;
}
/** What a picture looks like as a whole: lightness, colour strength, contrast, and how much of each hue. */
export interface Tone { l: number; c: number; k: number; hues: number[] }
/** `blob` and `upscaled` are keys into the media store, never the data itself. */
export interface Photo {
  id: string; name: string; blob: string; width: number; height: number;
  look: Look; crop: Crop; upscaled?: string; sample: boolean; tone?: Tone; /** The part that shows on the postcard. */ card?: Crop; back?: CardBack;
}
/** What is written and stuck on the back of a photo's postcard. */
export interface CardBack {
  text: string; to: string; font: FontId; colour: string; /** The photo whose stamp is used. Without it, or once that one is gone, the card's own. */ stamp?: string;
  mark: boolean; place: string; date: string; edge: boolean; seed: number;
}
interface Placed { id: string; x: number; y: number; size: number; rotation: number }
export type StampItem = Placed & { kind: 'stamp'; photoId: string; /** Only this stamp. Without it, the page's choice counts. */ stick?: StickId };
export type TextItem = Placed & { kind: 'text'; text: string; font: FontId; colour: string };
export type StickerItem = Placed & { kind: 'sticker'; sticker: StickerId; colour: string; place?: string; date?: string };
export type Item = StampItem | TextItem | StickerItem;

export interface CollectionDoc {
  mode: CollectionMode; columns: number; title: string; background: string; names: boolean; format: FormatId | 'auto';
}
export interface Doc {
  version: 1;
  photos: Photo[];
  slambook: { format: FormatId; theme: ThemeId; stick: StickId; arrange: ArrangeId; seed: number; touched: boolean; items: Item[] };
  collection: CollectionDoc;
  postcard: { shape: CardShape; colours: 'pop' | 'true' | 'ink'; detail: number; wobble: number; marks: boolean; seed: number };
  /** `auto` is the largest size the photos fill. */
  export: { width: SizeId | 'auto'; type: FileType; background: string };
}
export interface Size { width: number; height: number }
export type Drawable = CanvasImageSource & Size;
