export const slugify = (text: string) => 
  text.toLowerCase().replace(/ & /g, '-').replace(/ /g, '-').replace(/[^a-z0-9-]/g, '');

export interface VisualItem {
  title: string;
  imageUrl: string;
  targetCategory: string; // Used to filter actual products
}

export interface CollectionGroup {
  title: string;
  slug: string;
  imageUrl: string; // Group preview image
  items: VisualItem[];
}

export interface CollectionData {
  id: string;
  title: string;
  isMega: boolean;
  // If isMega = true, it has groups
  groups?: CollectionGroup[];
  // If isMega = false, it has items directly
  items?: VisualItem[];
}

// Reusable high-quality images for mocking
const images = {
  traditional: 'https://images.unsplash.com/photo-1610419363520-21a1f0a2ba89?q=80&w=800&auto=format&fit=crop',
  fusion: 'https://images.unsplash.com/photo-1583391733975-c9a929112443?q=80&w=800&auto=format&fit=crop',
  modest: 'https://images.unsplash.com/photo-1512413914564-16e7884d59bc?q=80&w=800&auto=format&fit=crop',
  bottoms: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?q=80&w=800&auto=format&fit=crop',
  essentials: 'https://images.unsplash.com/photo-1594035910387-fea477274976?q=80&w=800&auto=format&fit=crop',
  jewellery: 'https://images.unsplash.com/photo-1599643478514-4a4208a0d4c6?q=80&w=800&auto=format&fit=crop',
  shoes: 'https://images.unsplash.com/photo-1603487742131-4160ec999306?q=80&w=800&auto=format&fit=crop',
  bags: 'https://images.unsplash.com/photo-1584916201218-f4242ceb4809?q=80&w=800&auto=format&fit=crop',
  fragrance: 'https://images.unsplash.com/photo-1592945403244-3281434ebaf1?q=80&w=800&auto=format&fit=crop',
  skincare: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?q=80&w=800&auto=format&fit=crop',
  makeup: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?q=80&w=800&auto=format&fit=crop'
};

export const collections: Record<string, CollectionData> = {
  clothing: {
    id: 'clothing',
    title: 'Women Clothing',
    isMega: true,
    groups: [
      {
        title: 'Traditional & Festive',
        slug: slugify('Traditional & Festive'),
        imageUrl: images.traditional,
        items: [
          { title: 'THREE PIECE', imageUrl: images.traditional, targetCategory: 'three_piece' },
          { title: 'TWO PIECE', imageUrl: images.traditional, targetCategory: 'two_piece' },
          { title: 'SHALWAR KAMEEZ', imageUrl: images.traditional, targetCategory: 'salwar_kameez' },
          { title: 'SAREE', imageUrl: images.traditional, targetCategory: 'saree' },
          { title: 'BLOUSE', imageUrl: images.traditional, targetCategory: 'blouse' },
          { title: 'UNSTITCHED FABRICS', imageUrl: images.traditional, targetCategory: 'unstitched' }
        ]
      },
      {
        title: 'Fusion & Western Tops',
        slug: slugify('Fusion & Western Tops'),
        imageUrl: images.fusion,
        items: [
          { title: 'KURTIS & KURTAS', imageUrl: images.fusion, targetCategory: 'kurti' },
          { title: 'FROCK', imageUrl: images.fusion, targetCategory: 'frock' },
          { title: 'KAFTAN', imageUrl: images.fusion, targetCategory: 'kaftan' },
          { title: 'TOPS & T-SHIRTS', imageUrl: images.fusion, targetCategory: 'tops' },
          { title: 'CO-ORD SETS', imageUrl: images.fusion, targetCategory: 'coord' }
        ]
      },
      {
        title: 'Modest Wear & Layering',
        slug: slugify('Modest Wear & Layering'),
        imageUrl: images.modest,
        items: [
          { title: 'ABAYAS & GOWNS', imageUrl: images.modest, targetCategory: 'abaya' },
          { title: 'INNER LONG DRESSES', imageUrl: images.modest, targetCategory: 'inner_dress' },
          { title: 'SHRUGS & KOTIS', imageUrl: images.modest, targetCategory: 'shrug' },
          { title: 'PONCHO', imageUrl: images.modest, targetCategory: 'poncho' }
        ]
      },
      {
        title: 'Bottoms',
        slug: slugify('Bottoms'),
        imageUrl: images.bottoms,
        items: [
          { title: 'PANTS', imageUrl: images.bottoms, targetCategory: 'pant' },
          { title: 'PALAZZOS & LEGGINGS', imageUrl: images.bottoms, targetCategory: 'palazzo' },
          { title: 'SKIRTS', imageUrl: images.bottoms, targetCategory: 'skirt' },
          { title: 'DENIM & JEANS', imageUrl: images.bottoms, targetCategory: 'jeans' }
        ]
      },
      {
        title: 'Essentials & Seasonal',
        slug: slugify('Essentials & Seasonal'),
        imageUrl: images.essentials,
        items: [
          { title: 'NIGHTWEAR', imageUrl: images.essentials, targetCategory: 'nightwear' },
          { title: 'INNER SLIPS & CAMISOLES', imageUrl: images.essentials, targetCategory: 'inner_slip' },
          { title: 'OUTERWEAR & SWEATERS', imageUrl: images.essentials, targetCategory: 'outerwear' }
        ]
      }
    ]
  },
  jewellery: {
    id: 'jewellery',
    title: 'Jewellery Collections',
    isMega: false,
    items: [
      { title: 'EARRINGS & JHUMKAS', imageUrl: images.jewellery, targetCategory: 'earrings' },
      { title: 'NECKLACES & PENDANTS', imageUrl: images.jewellery, targetCategory: 'necklaces' },
      { title: 'CHOKERS & HEAVY SETS', imageUrl: images.jewellery, targetCategory: 'chokers' },
      { title: 'BANGLES & TRADITIONAL CHURIS', imageUrl: images.jewellery, targetCategory: 'bangles' },
      { title: 'BRACELETS', imageUrl: images.jewellery, targetCategory: 'bracelets' },
      { title: 'RINGS', imageUrl: images.jewellery, targetCategory: 'rings' },
      { title: 'ANKLETS & PAYELS', imageUrl: images.jewellery, targetCategory: 'anklets' },
      { title: 'NOSE PINS & NATHS', imageUrl: images.jewellery, targetCategory: 'nose_pins' }
    ]
  },
  accessories: {
    id: 'accessories',
    title: 'Accessories',
    isMega: true,
    groups: [
      {
        title: 'Modest Care Utilities',
        slug: slugify('Modest Care Utilities'),
        imageUrl: images.modest,
        items: [
          { title: 'HIJABS', imageUrl: images.modest, targetCategory: 'hijabs' },
          { title: 'SCARVES', imageUrl: images.modest, targetCategory: 'scarves' },
          { title: 'ORNAS & DUPATTAS', imageUrl: images.modest, targetCategory: 'orna' },
          { title: 'SHAWLS', imageUrl: images.modest, targetCategory: 'shawls' },
          { title: 'HIJAB CAPS & BANDS', imageUrl: images.modest, targetCategory: 'hijab_caps' },
          { title: 'HIJAB PINS & BROOCHES', imageUrl: images.modest, targetCategory: 'hijab_pins' }
        ]
      },
      {
        title: 'Bags & Accents',
        slug: slugify('Bags & Accents'),
        imageUrl: images.bags,
        items: [
          { title: 'CLUTCHES & POTLI BAGS', imageUrl: images.bags, targetCategory: 'clutches' },
          { title: 'HANDBAGS & TOTES', imageUrl: images.bags, targetCategory: 'handbags' },
          { title: 'HAIR BANDS & CLIPS', imageUrl: images.bags, targetCategory: 'hair_accessories' },
          { title: 'SCRUNCHIES', imageUrl: images.bags, targetCategory: 'scrunchies' },
          { title: 'FASHION BELTS', imageUrl: images.bags, targetCategory: 'belts' },
          { title: 'SUNGLASSES', imageUrl: images.bags, targetCategory: 'sunglasses' }
        ]
      }
    ]
  },
  shoes: {
    id: 'shoes',
    title: 'Footwear',
    isMega: false,
    items: [
      { title: 'TRADITIONAL JUTTIS & NAGRAS', imageUrl: images.shoes, targetCategory: 'juttis' },
      { title: 'PARTY HEELS & STILETTOS', imageUrl: images.shoes, targetCategory: 'heels' },
      { title: 'CASUAL FLATS & SANDALS', imageUrl: images.shoes, targetCategory: 'flats' },
      { title: 'MULES & SLIDES', imageUrl: images.shoes, targetCategory: 'mules' },
      { title: 'WEDGES & PLATFORMS', imageUrl: images.shoes, targetCategory: 'wedges' },
      { title: 'SOCKS & STOCKINGS', imageUrl: images.shoes, targetCategory: 'socks' }
    ]
  },
  'self-care': {
    id: 'self-care',
    title: 'Self Care & Beauty',
    isMega: true,
    groups: [
      {
        title: 'Skincare',
        slug: slugify('Skincare'),
        imageUrl: images.skincare,
        items: [
          { title: 'CLEANSER & FACE WASH', imageUrl: images.skincare, targetCategory: 'cleanser' },
          { title: 'TONER & FACE MIST', imageUrl: images.skincare, targetCategory: 'toner' },
          { title: 'SERUM & ESSENCE', imageUrl: images.skincare, targetCategory: 'serum' },
          { title: 'MOISTURIZER & DAY/NIGHT CREAM', imageUrl: images.skincare, targetCategory: 'moisturizer' },
          { title: 'SUN PROTECTION / SUNSCREEN', imageUrl: images.skincare, targetCategory: 'sunscreen' },
          { title: 'EYE CARE (CREAMS & PATCHES)', imageUrl: images.skincare, targetCategory: 'eye_care' },
          { title: 'LIP CARE (BALMS & SCRUBS)', imageUrl: images.skincare, targetCategory: 'lip_care' },
          { title: 'MASK & PACK', imageUrl: images.skincare, targetCategory: 'mask' },
          { title: 'SCRUB & EXFOLIATOR', imageUrl: images.skincare, targetCategory: 'scrub' }
        ]
      },
      {
        title: 'Haircare',
        slug: slugify('Haircare'),
        imageUrl: 'https://images.unsplash.com/photo-1522337660859-02fbefca4702?q=80&w=800&auto=format&fit=crop', // generic haircare image
        items: [
          { title: 'SHAMPOO', imageUrl: 'https://images.unsplash.com/photo-1522337660859-02fbefca4702?q=80&w=800&auto=format&fit=crop', targetCategory: 'shampoo' },
          { title: 'CONDITIONER', imageUrl: 'https://images.unsplash.com/photo-1522337660859-02fbefca4702?q=80&w=800&auto=format&fit=crop', targetCategory: 'conditioner' },
          { title: 'HAIR MASK & DEEP TREATMENT', imageUrl: 'https://images.unsplash.com/photo-1522337660859-02fbefca4702?q=80&w=800&auto=format&fit=crop', targetCategory: 'hair_mask' },
          { title: 'HAIR OIL', imageUrl: 'https://images.unsplash.com/photo-1522337660859-02fbefca4702?q=80&w=800&auto=format&fit=crop', targetCategory: 'hair_oil' },
          { title: 'HAIR SERUM & LEAVE-IN', imageUrl: 'https://images.unsplash.com/photo-1522337660859-02fbefca4702?q=80&w=800&auto=format&fit=crop', targetCategory: 'hair_serum' },
          { title: 'HAIR COLOR', imageUrl: 'https://images.unsplash.com/photo-1522337660859-02fbefca4702?q=80&w=800&auto=format&fit=crop', targetCategory: 'hair_color' },
          { title: 'HAIR STYLING (GELS/SPRAYS)', imageUrl: 'https://images.unsplash.com/photo-1522337660859-02fbefca4702?q=80&w=800&auto=format&fit=crop', targetCategory: 'hair_styling' }
        ]
      },
      {
        title: 'Makeup & Cosmetics',
        slug: slugify('Makeup & Cosmetics'),
        imageUrl: images.makeup,
        items: [
          { title: 'FACE MAKEUP (FOUNDATION)', imageUrl: images.makeup, targetCategory: 'face_makeup' },
          { title: 'EYE MAKEUP (MASCARA, LINER)', imageUrl: images.makeup, targetCategory: 'eye_makeup' },
          { title: 'LIP MAKEUP (LIPSTICKS, TINTS)', imageUrl: images.makeup, targetCategory: 'lip_makeup' },
          { title: 'NAIL POLISH & CARE', imageUrl: images.makeup, targetCategory: 'nail_polish' },
          { title: 'MAKEUP BRUSHES & TOOLS', imageUrl: images.makeup, targetCategory: 'makeup_brushes' },
          { title: 'MAKEUP REMOVER', imageUrl: images.makeup, targetCategory: 'makeup_remover' }
        ]
      },
      {
        title: 'Bath & Body',
        slug: slugify('Bath & Body'),
        imageUrl: 'https://images.unsplash.com/photo-1552693673-1bf958298935?q=80&w=800&auto=format&fit=crop',
        items: [
          { title: 'BODY WASH & SHOWER GEL', imageUrl: 'https://images.unsplash.com/photo-1552693673-1bf958298935?q=80&w=800&auto=format&fit=crop', targetCategory: 'body_wash' },
          { title: 'BODY LOTION & BUTTER', imageUrl: 'https://images.unsplash.com/photo-1552693673-1bf958298935?q=80&w=800&auto=format&fit=crop', targetCategory: 'body_lotion' },
          { title: 'BODY SCRUB & EXFOLIATOR', imageUrl: 'https://images.unsplash.com/photo-1552693673-1bf958298935?q=80&w=800&auto=format&fit=crop', targetCategory: 'body_scrub' },
          { title: 'HAND & FOOT CARE', imageUrl: 'https://images.unsplash.com/photo-1552693673-1bf958298935?q=80&w=800&auto=format&fit=crop', targetCategory: 'hand_foot_care' },
          { title: 'BODY OIL & MASSAGERS', imageUrl: 'https://images.unsplash.com/photo-1552693673-1bf958298935?q=80&w=800&auto=format&fit=crop', targetCategory: 'body_oil' },
          { title: 'DEODORANT & ROLL-ON', imageUrl: 'https://images.unsplash.com/photo-1552693673-1bf958298935?q=80&w=800&auto=format&fit=crop', targetCategory: 'deodorant' }
        ]
      },
      {
        title: 'Tools & Personal Hygiene',
        slug: slugify('Tools & Personal Hygiene'),
        imageUrl: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?q=80&w=800&auto=format&fit=crop',
        items: [
          { title: 'FACIAL ROLLERS & GUA SHA', imageUrl: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?q=80&w=800&auto=format&fit=crop', targetCategory: 'facial_tools' },
          { title: 'HAIR TOOLS', imageUrl: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?q=80&w=800&auto=format&fit=crop', targetCategory: 'hair_tools' },
          { title: 'TRIMMERS & SHAVERS', imageUrl: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?q=80&w=800&auto=format&fit=crop', targetCategory: 'shavers' },
          { title: 'SANITARY PADS & LINERS', imageUrl: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?q=80&w=800&auto=format&fit=crop', targetCategory: 'sanitary_pads' },
          { title: 'INTIMATE CARE PRODUCTS', imageUrl: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?q=80&w=800&auto=format&fit=crop', targetCategory: 'intimate_care' }
        ]
      }
    ]
  },
  fragrance: {
    id: 'fragrance',
    title: 'Fragrances',
    isMega: false,
    items: [
      { title: 'PERFUME (EDP / EDT)', imageUrl: images.fragrance, targetCategory: 'perfume' },
      { title: 'BODY MIST & BODY SPRAY', imageUrl: images.fragrance, targetCategory: 'body_mist' },
      { title: 'ATTAR & CONCENTRATED OILS', imageUrl: images.fragrance, targetCategory: 'attar' },
      { title: 'SCENTED CANDLES & ROOM DIFFUSERS', imageUrl: images.fragrance, targetCategory: 'candles' }
    ]
  }
};
