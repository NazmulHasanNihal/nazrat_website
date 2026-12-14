export interface Product {
  id: string;
  title: string;
  price: number;
  description: string;
  imageUrl: string;
  sku: string;
  category: string;
  isNew: boolean;
  colors?: string[];
  subCategory?: string;
  tag?: string;
  material?: string;
  images?: string[];
}

export const products: Product[] = [
  {
    id: 'saree-midnight',
    title: 'Midnight Elegance Saree',
    price: 4500,
    description: 'A stunning deep blue georgette saree with intricate silver zari work. Perfect for evening occasions.',
    imageUrl: 'https://images.unsplash.com/photo-1605763240000-7e93b172d754?q=80&w=800&auto=format&fit=crop',
    sku: 'NZR-SAR-001',
    category: 'clothing',
    isNew: true,
    colors: ['bg-blue-900', 'bg-black'],
    subCategory: 'Saree',
    tag: 'Trending',
    material: 'Georgette',
    images: [
      'https://images.unsplash.com/photo-1605763240000-7e93b172d754?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=800&auto=format&fit=crop'
    ]
  },
  {
    id: 'kurtis-floral',
    title: 'Floral Summer Kurti',
    price: 2100,
    description: 'Lightweight cotton kurti with delicate hand-block floral prints. Comfortable and stylish.',
    imageUrl: 'https://images.unsplash.com/photo-1561414927-6d86591d0c4f?q=80&w=800&auto=format&fit=crop',
    sku: 'NZR-KUR-002',
    category: 'clothing',
    isNew: false,
    colors: ['bg-pink-200', 'bg-white'],
    subCategory: 'Kurtis & Kurtas',
    tag: 'Classic',
    material: 'Cotton',
    images: [
      'https://images.unsplash.com/photo-1561414927-6d86591d0c4f?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1609357605129-26f69add5d6e?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1608748010899-18f300247112?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1561414927-6d86591d0c4f?q=80&w=800&auto=format&fit=crop'
    ]
  },
  {
    id: 'jewellery-choker',
    title: 'Kundan Pearl Choker',
    price: 3200,
    description: 'Traditional kundan choker set with pearl drops. Includes matching earrings.',
    imageUrl: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?q=80&w=800&auto=format&fit=crop',
    sku: 'NZR-JEW-001',
    category: 'jewellery',
    isNew: true,
    subCategory: 'Chokers & Heavy Sets',
    tag: 'Bestseller',
    material: 'Kundan & Pearls',
    images: [
      'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1605100804763-247f67b3557e?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?q=80&w=800&auto=format&fit=crop'
    ]
  },
  {
    id: 'shoes-flats',
    title: 'Embellished Khussa',
    price: 1800,
    description: 'Handcrafted leather khussa with intricate beadwork and embroidery.',
    imageUrl: 'https://images.unsplash.com/photo-1603487742131-4160ec999306?q=80&w=800&auto=format&fit=crop',
    sku: 'NZR-SHO-001',
    category: 'shoes',
    isNew: false,
    subCategory: 'Traditional Juttis & Nagras',
    tag: 'Handcrafted',
    material: 'Leather',
    images: [
      'https://images.unsplash.com/photo-1603487742131-4160ec999306?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1549298916-b41d501d3772?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?q=80&w=800&auto=format&fit=crop'
    ]
  },
  {
    id: 'fragrance-oud',
    title: 'Premium Royal Oud',
    price: 5500,
    description: 'A long-lasting, luxurious oud fragrance with notes of amber and rose.',
    imageUrl: 'https://images.unsplash.com/photo-1541643600914-78b084683601?q=80&w=800&auto=format&fit=crop',
    sku: 'NZR-FRA-001',
    category: 'fragrance',
    isNew: true,
    subCategory: 'Perfume (EDP / EDT)',
    tag: 'Luxury',
    material: 'Oud Blend',
    images: [
      'https://images.unsplash.com/photo-1541643600914-78b084683601?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1541643600914-78b084683601?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1594035910387-fea47794261f?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1523293182086-7651a899d37f?q=80&w=800&auto=format&fit=crop'
    ]
  },
  {
    id: 'saree-crimson',
    title: 'Crimson Silk Saree',
    price: 6000,
    description: 'Pure silk saree in vibrant crimson red with gold border. A classic choice.',
    imageUrl: 'https://images.unsplash.com/photo-1581044777550-4cfa60707c03?q=80&w=800&auto=format&fit=crop',
    sku: 'NZR-SAR-002',
    category: 'clothing',
    isNew: true,
    colors: ['bg-red-700', 'bg-red-900'],
    subCategory: 'Saree',
    tag: 'Wedding',
    material: 'Pure Silk',
    images: [
      'https://images.unsplash.com/photo-1581044777550-4cfa60707c03?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=800&auto=format&fit=crop'
    ]
  },
  {
    id: 'suit-embroidered',
    title: 'Embroidered 3-Piece Suit',
    price: 3800,
    description: 'Unstitched 3-piece suit with heavy embroidery on the neckline and dupatta.',
    imageUrl: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=800&auto=format&fit=crop',
    sku: 'NZR-SUI-001',
    category: 'clothing',
    isNew: false,
    colors: ['bg-green-700', 'bg-teal-600'],
    subCategory: 'Three Piece',
    tag: 'Premium',
    material: 'Linen',
    images: [
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=800&auto=format&fit=crop'
    ]
  },
  {
    id: 'accessories-bag',
    title: 'Leather Tote Bag',
    price: 4200,
    description: 'Spacious everyday tote bag made from premium genuine leather.',
    imageUrl: 'https://images.unsplash.com/photo-1584916201218-f4242ceb4809?q=80&w=800&auto=format&fit=crop',
    sku: 'NZR-ACC-001',
    category: 'accessories',
    isNew: false,
    subCategory: 'Handbags & Totes',
    tag: 'Classic',
    material: 'Genuine Leather',
    images: [
      'https://images.unsplash.com/photo-1584916201218-f4242ceb4809?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?q=80&w=800&auto=format&fit=crop'
    ]
  },
  {
    id: 'selfcare-rosewater-mist',
    title: 'Rosewater Hydrating Face Mist',
    price: 950,
    description: 'Pure organic rosewater face mist that hydrates, tones, and refreshes the skin instantly. Made with steam-distilled damask roses.',
    imageUrl: 'https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?q=80&w=800&auto=format&fit=crop',
    sku: 'NZR-SC-002',
    category: 'self-care',
    isNew: true,
    subCategory: 'Toner & Face Mist',
    tag: 'Trending',
    material: 'Organic Rosewater',
    images: [
      'https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1616683693504-3ea7e9ad6fec?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?q=80&w=800&auto=format&fit=crop'
    ]
  },
  {
    id: 'clothing-kaftan-silk',
    title: 'Royal Silk Kaftan',
    price: 5200,
    description: 'Luxurious free-flowing silk kaftan with premium metallic embroidery and adjustable waist-tie for a regal silhouette.',
    imageUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=800&auto=format&fit=crop',
    sku: 'NZR-CL-003',
    category: 'clothing',
    isNew: true,
    colors: ['bg-amber-800', 'bg-indigo-900'],
    subCategory: 'Kaftan',
    tag: 'Premium',
    material: 'Silk Blend',
    images: [
      'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1608748010899-18f300247112?q=80&w=800&auto=format&fit=crop'
    ]
  },
  {
    id: 'jewellery-jhumka-gold',
    title: 'Antique Gold Jhumka Earrings',
    price: 1650,
    description: 'Exquisite traditional gold-plated jhumkas with intricate filigree work and dangling seed pearls.',
    imageUrl: 'https://images.unsplash.com/photo-1635767798638-3e25273a8236?q=80&w=800&auto=format&fit=crop',
    sku: 'NZR-JW-002',
    category: 'jewellery',
    isNew: false,
    subCategory: 'Earrings & Jhumkas',
    tag: 'Bestseller',
    material: 'Gold-plated Brass',
    images: [
      'https://images.unsplash.com/photo-1635767798638-3e25273a8236?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1605100804763-247f67b3557e?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?q=80&w=800&auto=format&fit=crop'
    ]
  },
  {
    id: 'fragrance-attar-oud',
    title: 'Dehn Al Oud Attar',
    price: 2800,
    description: 'Pure concentrated perfume oil featuring aged Cambodian oud, blended with rich sandalwood and soft musk.',
    imageUrl: 'https://images.unsplash.com/photo-1547887537-6158d64c35b3?q=80&w=800&auto=format&fit=crop',
    sku: 'NZR-FR-003',
    category: 'fragrance',
    isNew: true,
    subCategory: 'Attar & Concentrated Oils',
    tag: 'Exclusive',
    material: 'Pure Concentrated Attar',
    images: [
      'https://images.unsplash.com/photo-1547887537-6158d64c35b3?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1523293182086-7651a899d37f?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1547887537-6158d64c35b3?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1594035910387-fea47794261f?q=80&w=800&auto=format&fit=crop'
    ]
  }
];

export const getProductById = (id: string): Product | undefined => {
  return products.find(p => p.id === id);
};

export const searchProducts = (query: string): Product[] => {
  const lowerQuery = query.toLowerCase();
  return products.filter(p => 
    p.title.toLowerCase().includes(lowerQuery) || 
    p.description.toLowerCase().includes(lowerQuery) ||
    p.category.toLowerCase().includes(lowerQuery)
  );
};

export const getProductsByCategory = (category: string): Product[] => {
  if (!category || category === 'all') return products;
  return products.filter(p => p.category.toLowerCase() === category.toLowerCase());
};
