import { Product } from '../types';

export const CATEGORIES = [
  'All',
  'Burgers',
  'Wraps',
  'Sides',
  'Drinks',
  'Smoothies'
] as const;

export const PROMO_CODES: Record<string, number> = {
  FRESHBITE10: 10,
  OSUFIRST: 15,
  FREEDELIVERY: 10
};

export const MOCK_PRODUCTS: Product[] = [
  {
    id: 'prod-1',
    name: 'Truffle Smash Burger',
    description: 'Smashed wagyu beef, aged gruyere, black truffle aioli, caramelized onions, house pickles on brioche.',
    price: 45.0,
    category: 'Burgers',
    imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',
    rating: 4.8,
    orderCount: 520,
    isAvailable: true,
    sizes: [
      { name: 'Regular', priceDelta: 0 },
      { name: 'Large', priceDelta: 15 }
    ],
    addons: [
      { id: 'add-1', name: 'Extra Cheese', price: 5.0 },
      { id: 'add-2', name: 'Crispy Bacon', price: 8.0 },
      { id: 'add-3', name: 'Fried Egg', price: 6.0 },
      { id: 'add-4', name: 'Spicy Shito Aioli', price: 4.0 }
    ]
  },
  {
    id: 'prod-2',
    name: 'Crispy Double Cheeseburger',
    description: 'Two grass-fed patties, double cheddar cheese, shredded iceberg lettuce, secret house sauce.',
    price: 40.0,
    category: 'Burgers',
    imageUrl: 'https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=600&q=80',
    rating: 4.7,
    orderCount: 410,
    isAvailable: true,
    sizes: [
      { name: 'Regular', priceDelta: 0 },
      { name: 'Large', priceDelta: 14 }
    ],
    addons: [
      { id: 'add-1', name: 'Extra Melted Cheddar', price: 4.0 },
      { id: 'add-2', name: 'Caramelized Onions', price: 3.0 }
    ]
  },
  {
    id: 'prod-3',
    name: 'Grilled Suya Chicken Wrap',
    description: 'Spiced northern Ghanaian suya chicken breast, shredded cabbage, tomato salsa, creamy garlic dressing in a toasted tortilla.',
    price: 38.0,
    category: 'Wraps',
    imageUrl: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=600&q=80',
    rating: 4.9,
    orderCount: 680,
    isAvailable: true,
    sizes: [
      { name: 'Regular', priceDelta: 0 },
      { name: 'Large', priceDelta: 12 }
    ],
    addons: [
      { id: 'add-avocado', name: 'Fresh Avocado Slice', price: 6.0 },
      { id: 'add-cheese', name: 'Extra Mozzarella', price: 5.0 },
      { id: 'add-shito', name: 'Extra Suya Yaji Spice', price: 3.0 }
    ]
  },
  {
    id: 'prod-4',
    name: 'Tender Beef & Kelewele Wrap',
    description: 'Slow-braised spiced beef chunks paired with sweet spicy kelewele plantains, red onions and shito mayo.',
    price: 42.0,
    category: 'Wraps',
    imageUrl: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=600&q=80',
    rating: 4.9,
    orderCount: 510,
    isAvailable: true,
    sizes: [
      { name: 'Regular', priceDelta: 0 },
      { name: 'Large', priceDelta: 14 }
    ],
    addons: [
      { id: 'add-1', name: 'Extra Beef', price: 10.0 },
      { id: 'add-2', name: 'Extra Kelewele', price: 7.0 }
    ]
  },
  {
    id: 'prod-5',
    name: 'Truffle Parmesan Loaded Fries',
    description: 'Hand-cut russet potatoes tossed in aromatic white truffle oil, grated parmesan and fresh parsley.',
    price: 25.0,
    category: 'Sides',
    imageUrl: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=600&q=80',
    rating: 4.7,
    orderCount: 380,
    isAvailable: true,
    sizes: [
      { name: 'Regular', priceDelta: 0 },
      { name: 'Large', priceDelta: 10 }
    ],
    addons: [
      { id: 'add-bacon', name: 'Crispy Bacon Bits', price: 6.0 },
      { id: 'add-dip', name: 'Truffle Mayo Dip', price: 4.0 }
    ]
  },
  {
    id: 'prod-6',
    name: 'Crispy Spiced Kelewele',
    description: 'Golden fried ripe plantain cubes marinated with crushed ginger, calabash nutmeg, and red pepper.',
    price: 18.0,
    category: 'Sides',
    imageUrl: 'https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?auto=format&fit=crop&w=600&q=80',
    rating: 4.9,
    orderCount: 920,
    isAvailable: true,
    sizes: [
      { name: 'Regular', priceDelta: 0 },
      { name: 'Large', priceDelta: 8 }
    ],
    addons: [
      { id: 'add-peanuts', name: 'Roasted Peanuts', price: 3.0 }
    ]
  },
  {
    id: 'prod-7',
    name: 'Craft Hibiscus Sobolo Cooler',
    description: 'Cold-brewed organic hibiscus flowers, crushed ginger, black cloves, sweetened with raw honey & pineapple.',
    price: 14.0,
    category: 'Drinks',
    imageUrl: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80',
    rating: 4.9,
    orderCount: 840,
    isAvailable: true,
    sizes: [
      { name: 'Regular', priceDelta: 0 },
      { name: 'Large', priceDelta: 5 }
    ],
    addons: [
      { id: 'add-mint', name: 'Fresh Mint & Lime', price: 2.0 }
    ]
  },
  {
    id: 'prod-8',
    name: 'Tropical Mango Passion Smoothie',
    description: 'Pure blend of ripe Ghanaian mangoes, passion fruit pulp, Greek yoghurt and a touch of wild honey.',
    price: 22.0,
    category: 'Smoothies',
    imageUrl: 'https://images.unsplash.com/photo-1505252585461-04db1eb84625?auto=format&fit=crop&w=600&q=80',
    rating: 4.8,
    orderCount: 390,
    isAvailable: true,
    sizes: [
      { name: 'Regular', priceDelta: 0 },
      { name: 'Large', priceDelta: 6 }
    ],
    addons: [
      { id: 'add-chia', name: 'Chia Seeds', price: 3.0 },
      { id: 'add-protein', name: 'Whey Protein Scoop', price: 8.0 }
    ]
  }
];
