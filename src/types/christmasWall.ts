export type ChristmasFrameId =
  | 'emerald_gifts_baubles'
  | 'ivory_garland_fest'
  | 'crimson_gifts_gala'
  | 'midnight_ornament_cascade'
  | 'cream_scandi_trees'
  | 'burgundy_garland_arch'
  | 'snowy_slate_gifts'
  | 'pearl_candy_holiday'
  | 'emerald_garland_classic'
  | 'champagne_gift_parade'
  | 'obsidian_gold_baubles'
  | 'sage_festive_trees'
  | 'ivory_polaroid'
  | 'espresso_classic_gifts'
  | 'crimson_polaroid_joy'
  | 'pearl_cathedral_star';

export type ChristmasFrameGeometry =
  | 'double_foil'
  | 'polaroid'
  | 'stepped_deco'
  | 'arch'
  | 'museum_matte'
  | 'editorial_hairline';

export type ChristmasOrnamentMotif =
  | 'baubles_and_gifts'
  | 'garland_and_baubles'
  | 'gift_parade'
  | 'festive_trees_and_gifts'
  | 'ornament_cascade'
  | 'candy_ribbon_fest'
  | 'holly_sprig'
  | 'minimal_cross_star';

export type ChristmasFontFamily = 'el_messiri' | 'amiri' | 'plex';

export interface ChristmasFrameMeta {
  id: ChristmasFrameId;
  geometry: ChristmasFrameGeometry;
  motif: ChristmasOrnamentMotif;
  fontFamily: ChristmasFontFamily;
  bg: [string, string, string];
  accent: string;
  accentSoft: string;
  // Secondary festive graphic color (e.g. ruby ribbon, emerald box, crimson berry)
  festivePrimary: string;
  festiveSecondary: string;
  matte: string;
  topTextColor: string;
  bottomTextColor: string;
  isDark: boolean;
  windowRect: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  exportWidth: number;
  exportHeight: number;
  featured?: boolean;
}

// Locked, non-editable church dedication & Pope Athanasius family greeting
export const LOCKED_TOP_DEDICATION_AR = 'إهداء من كنيسة الملاك روفائيل بالعشرين فيصل';
export const LOCKED_TOP_DEDICATION_EN = 'From Archangel Raphael Church — Al-Eshreen Faisal';

export const LOCKED_BOTTOM_LINE1_AR = 'عيلة البابا أثناسيوس بتقولك';
export const LOCKED_BOTTOM_LINE2_AR = 'كل سنة وأنت وسطنا';
export const LOCKED_BOTTOM_GREETING_AR = `${LOCKED_BOTTOM_LINE1_AR} ${LOCKED_BOTTOM_LINE2_AR}`;

export const LOCKED_BOTTOM_LINE1_EN = 'Pope Athanasius Family wishes you';
export const LOCKED_BOTTOM_LINE2_EN = 'Every year blessed among us';
export const LOCKED_BOTTOM_GREETING_EN = `${LOCKED_BOTTOM_LINE1_EN}: ${LOCKED_BOTTOM_LINE2_EN}`;

export const CHRISTMAS_CALLIGRAPHY_CSS = '"Aref Ruqaa", "Amiri", serif';

export const CHRISTMAS_FONT_CSS: Record<ChristmasFontFamily, string> = {
  el_messiri: '"El Messiri", "Cairo", sans-serif',
  amiri: '"Amiri", "Times New Roman", serif',
  plex: '"IBM Plex Sans Arabic", "Cairo", sans-serif',
};

export const CHRISTMAS_FRAMES: ChristmasFrameMeta[] = [
  // 1. Featured (#1): Nordic Winter Slate + Silver & Gold Baubles + Gift Boxes
  {
    id: 'snowy_slate_gifts',
    geometry: 'editorial_hairline',
    motif: 'baubles_and_gifts',
    fontFamily: 'el_messiri',
    bg: ['#24374A', '#1B2B3B', '#14202C'],
    accent: '#DFE8F0',
    accentSoft: 'rgba(223, 232, 240, 0.4)',
    festivePrimary: '#C59F52',
    festiveSecondary: '#A82A36',
    matte: '#FFFFFF',
    topTextColor: '#EEF3F8',
    bottomTextColor: '#F6F9FC',
    isDark: true,
    windowRect: { left: 11.5, top: 18, width: 77, height: 61 },
    exportWidth: 2880,
    exportHeight: 3840,
    featured: true,
  },
  // 2. Featured (#2): Warm Cotton Ivory + Evergreen Top Garland + Hanging Ornaments & Gifts
  {
    id: 'ivory_garland_fest',
    geometry: 'editorial_hairline',
    motif: 'garland_and_baubles',
    fontFamily: 'el_messiri',
    bg: ['#FCF8F1', '#F7F1E5', '#EFE7D8'],
    accent: '#B5893D',
    accentSoft: 'rgba(181, 137, 61, 0.36)',
    festivePrimary: '#9E232E',
    festiveSecondary: '#1B4D3A',
    matte: '#FFFFFF',
    topTextColor: '#881E27',
    bottomTextColor: '#19352A',
    isDark: false,
    windowRect: { left: 11, top: 19, width: 78, height: 60.5 },
    exportWidth: 2880,
    exportHeight: 3840,
    featured: true,
  },
  // 3. Featured (#3): Winter Sage Cardstock + Illustrated Scandinavian Pine Trees & Gifts
  {
    id: 'sage_festive_trees',
    geometry: 'editorial_hairline',
    motif: 'festive_trees_and_gifts',
    fontFamily: 'plex',
    bg: ['#D8E0D4', '#CDD7C9', '#C0CCB9'],
    accent: '#234435',
    accentSoft: 'rgba(35, 68, 53, 0.32)',
    festivePrimary: '#9E2631',
    festiveSecondary: '#C89B3C',
    matte: '#FCFBF7',
    topTextColor: '#1B3429',
    bottomTextColor: '#182F25',
    isDark: false,
    windowRect: { left: 11.5, top: 17.5, width: 77, height: 61 },
    exportWidth: 2880,
    exportHeight: 3840,
    featured: true,
  },
  // 4. Forest Emerald + Hanging Gold/Ruby Baubles + Wrapped Gift Boxes
  {
    id: 'emerald_gifts_baubles',
    geometry: 'double_foil',
    motif: 'baubles_and_gifts',
    fontFamily: 'el_messiri',
    bg: ['#0E2E24', '#0B241C', '#071813'],
    accent: '#E2C06E',
    accentSoft: 'rgba(226, 192, 110, 0.42)',
    festivePrimary: '#B82936',
    festiveSecondary: '#F4DFAB',
    matte: '#FCF8F0',
    topTextColor: '#F3DC9C',
    bottomTextColor: '#FCF8EE',
    isDark: true,
    windowRect: { left: 11.5, top: 18, width: 77, height: 61 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
  // 3. Classic Ruby Crimson + Gold Hanging Baubles & Ivory Wrapped Presents
  {
    id: 'crimson_gifts_gala',
    geometry: 'double_foil',
    motif: 'baubles_and_gifts',
    fontFamily: 'el_messiri',
    bg: ['#861E26', '#6F171E', '#541015'],
    accent: '#ECCF8B',
    accentSoft: 'rgba(236, 207, 139, 0.42)',
    festivePrimary: '#1A4B38',
    festiveSecondary: '#FAF3E3',
    matte: '#FDF9F2',
    topTextColor: '#F9E7BE',
    bottomTextColor: '#FFF9EE',
    isDark: true,
    windowRect: { left: 11.5, top: 18, width: 77, height: 61 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
  // 4. Midnight Sapphire Arch + Hanging Star & Ornament Cascade + Gifts
  {
    id: 'midnight_ornament_cascade',
    geometry: 'arch',
    motif: 'ornament_cascade',
    fontFamily: 'amiri',
    bg: ['#0E1A30', '#0A1426', '#060D1A'],
    accent: '#E3C67C',
    accentSoft: 'rgba(227, 198, 124, 0.4)',
    festivePrimary: '#A82633',
    festiveSecondary: '#F5E4B7',
    matte: '#FAF6EE',
    topTextColor: '#F3DFAA',
    bottomTextColor: '#F6F2EA',
    isDark: true,
    windowRect: { left: 13.5, top: 17.5, width: 73, height: 61.5 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
  // 5. Scandinavian Warm Cream + Graphic Pine Trees + Gifts & String Bulbs
  {
    id: 'cream_scandi_trees',
    geometry: 'museum_matte',
    motif: 'festive_trees_and_gifts',
    fontFamily: 'el_messiri',
    bg: ['#F6F1E7', '#EFE8DA', '#E7DEC9'],
    accent: '#B58B3F',
    accentSoft: 'rgba(181, 139, 63, 0.35)',
    festivePrimary: '#1C4D3B',
    festiveSecondary: '#9E2A33',
    matte: '#FFFFFF',
    topTextColor: '#193C2F',
    bottomTextColor: '#7A1F26',
    isDark: false,
    windowRect: { left: 11.5, top: 17.5, width: 77, height: 61 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
  // 6. Imperial Burgundy Arch + Evergreen Garland & Gold Globes
  {
    id: 'burgundy_garland_arch',
    geometry: 'arch',
    motif: 'garland_and_baubles',
    fontFamily: 'amiri',
    bg: ['#4E111F', '#3B0C17', '#2A070F'],
    accent: '#E6C67A',
    accentSoft: 'rgba(230, 198, 122, 0.42)',
    festivePrimary: '#1B523D',
    festiveSecondary: '#FAF0DA',
    matte: '#FDF9F2',
    topTextColor: '#F5DFAA',
    bottomTextColor: '#FCF6EA',
    isDark: true,
    windowRect: { left: 13.5, top: 19, width: 73, height: 60 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
  // 8. Pure Pearl White + Classic Candy Ribbon Corners + Hanging Ornaments & Gifts
  {
    id: 'pearl_candy_holiday',
    geometry: 'double_foil',
    motif: 'candy_ribbon_fest',
    fontFamily: 'el_messiri',
    bg: ['#FFFFFF', '#FAF7F2', '#F4EFE7'],
    accent: '#B52C36',
    accentSoft: 'rgba(181, 44, 54, 0.28)',
    festivePrimary: '#194B38',
    festiveSecondary: '#C89B3C',
    matte: '#FFFFFF',
    topTextColor: '#8B1E28',
    bottomTextColor: '#16352A',
    isDark: false,
    windowRect: { left: 11.5, top: 18, width: 77, height: 61 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
  // 9. Emerald Evergreen + Garland Swag + Delicate Hanging Stars
  {
    id: 'emerald_garland_classic',
    geometry: 'museum_matte',
    motif: 'garland_and_baubles',
    fontFamily: 'amiri',
    bg: ['#153B2E', '#0F2E24', '#0A2019'],
    accent: '#E2C375',
    accentSoft: 'rgba(226, 195, 117, 0.4)',
    festivePrimary: '#A62632',
    festiveSecondary: '#F8ECD0',
    matte: '#FCF9F2',
    topTextColor: '#F3DFAC',
    bottomTextColor: '#FAF5E8',
    isDark: true,
    windowRect: { left: 11, top: 19, width: 78, height: 60.5 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
  // 10. Champagne Alabaster + Editorial Gift Parade flanking bottom
  {
    id: 'champagne_gift_parade',
    geometry: 'museum_matte',
    motif: 'gift_parade',
    fontFamily: 'amiri',
    bg: ['#FCF9F3', '#F6F1E6', '#EFE7D7'],
    accent: '#B89042',
    accentSoft: 'rgba(184, 144, 66, 0.36)',
    festivePrimary: '#98232E',
    festiveSecondary: '#1B4E3B',
    matte: '#FFFFFF',
    topTextColor: '#1B3A2E',
    bottomTextColor: '#7A1E26',
    isDark: false,
    windowRect: { left: 11, top: 15.5, width: 78, height: 61.5 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
  // 11. Matte Obsidian Gala + Brushed Brass Baubles & Stepped Art-Deco
  {
    id: 'obsidian_gold_baubles',
    geometry: 'stepped_deco',
    motif: 'ornament_cascade',
    fontFamily: 'el_messiri',
    bg: ['#18181B', '#111113', '#0A0A0C'],
    accent: '#E0BE6C',
    accentSoft: 'rgba(224, 190, 108, 0.38)',
    festivePrimary: '#9D222E',
    festiveSecondary: '#F6E6BD',
    matte: '#F9F5EC',
    topTextColor: '#F0D796',
    bottomTextColor: '#F7F2E6',
    isDark: true,
    windowRect: { left: 11.5, top: 17.5, width: 77, height: 61 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
  // 13. Warm Archival Polaroid + Fine Gold Hairline & Holly Sprigs
  {
    id: 'ivory_polaroid',
    geometry: 'polaroid',
    motif: 'holly_sprig',
    fontFamily: 'amiri',
    bg: ['#FAF6EE', '#F5EFE3', '#EEE5D5'],
    accent: '#B48A3E',
    accentSoft: 'rgba(180, 138, 62, 0.35)',
    festivePrimary: '#9B242F',
    festiveSecondary: '#1B4B39',
    matte: '#FFFFFF',
    topTextColor: '#7E2429',
    bottomTextColor: '#1C2B25',
    isDark: false,
    windowRect: { left: 8.5, top: 14, width: 83, height: 64 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
  // 14. Warm Espresso Bronze + Gift Parade & Gold Trim
  {
    id: 'espresso_classic_gifts',
    geometry: 'double_foil',
    motif: 'gift_parade',
    fontFamily: 'amiri',
    bg: ['#2E2119', '#241913', '#19110D'],
    accent: '#DFBE81',
    accentSoft: 'rgba(223, 190, 129, 0.42)',
    festivePrimary: '#9B2834',
    festiveSecondary: '#20523E',
    matte: '#FCF8F0',
    topTextColor: '#F0D9AA',
    bottomTextColor: '#F8F1E4',
    isDark: true,
    windowRect: { left: 11, top: 15.5, width: 78, height: 61.5 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
  // 15. Joyful Ruby Polaroid + Overhead Hanging Baubles & Gifts
  {
    id: 'crimson_polaroid_joy',
    geometry: 'polaroid',
    motif: 'candy_ribbon_fest',
    fontFamily: 'el_messiri',
    bg: ['#7E1D25', '#6A161D', '#521015'],
    accent: '#ECCF8B',
    accentSoft: 'rgba(236, 207, 139, 0.4)',
    festivePrimary: '#194B38',
    festiveSecondary: '#FFF8EA',
    matte: '#FFFFFF',
    topTextColor: '#F9E7BE',
    bottomTextColor: '#FFF9EF',
    isDark: true,
    windowRect: { left: 8.5, top: 17.5, width: 83, height: 61.5 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
  // 16. Pure Pearl Cathedral + Minimal Cross-Star Crest
  {
    id: 'pearl_cathedral_star',
    geometry: 'editorial_hairline',
    motif: 'minimal_cross_star',
    fontFamily: 'amiri',
    bg: ['#FFFFFF', '#FAF8F5', '#F3EFE9'],
    accent: '#B08A43',
    accentSoft: 'rgba(176, 138, 67, 0.36)',
    festivePrimary: '#96232D',
    festiveSecondary: '#1B4B39',
    matte: '#FFFFFF',
    topTextColor: '#7A1F26',
    bottomTextColor: '#1E2723',
    isDark: false,
    windowRect: { left: 10, top: 14, width: 80, height: 64.5 },
    exportWidth: 2880,
    exportHeight: 3840,
  },
];

export function getChristmasFrameMeta(id: ChristmasFrameId): ChristmasFrameMeta {
  return CHRISTMAS_FRAMES.find((f) => f.id === id) || CHRISTMAS_FRAMES[0];
}
