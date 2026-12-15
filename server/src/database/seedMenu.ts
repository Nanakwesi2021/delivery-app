// Launch menu, kept in step with the app design (src/data/mockData.ts).
// Only used to seed an empty database; the kitchen edits the live menu in the app.
export const SEED_MENU = [
  {
    "id": "prod-1",
    "name": "Truffle Smash Burger",
    "category": "Burgers",
    "description": "Smashed wagyu beef, aged gruyere, black truffle aioli, caramelized onions, house pickles on brioche.",
    "base_price": 45,
    "image_url": "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80",
    "calories": 650,
    "is_available": 1,
    "sizes": [
      {
        "id": "s1",
        "name": "Regular",
        "priceModifier": 0
      },
      {
        "id": "s2",
        "name": "Large",
        "priceModifier": 15
      }
    ],
    "addons": [
      {
        "id": "add-1",
        "name": "Extra Cheese",
        "price": 5
      },
      {
        "id": "add-2",
        "name": "Crispy Bacon",
        "price": 8
      },
      {
        "id": "add-3",
        "name": "Fried Egg",
        "price": 6
      },
      {
        "id": "add-4",
        "name": "Spicy Shito Aioli",
        "price": 4
      }
    ]
  },
  {
    "id": "prod-2",
    "name": "Crispy Double Cheeseburger",
    "category": "Burgers",
    "description": "Two grass-fed patties, double cheddar cheese, shredded iceberg lettuce, secret house sauce.",
    "base_price": 40,
    "image_url": "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=600&q=80",
    "calories": 650,
    "is_available": 1,
    "sizes": [
      {
        "id": "s1",
        "name": "Regular",
        "priceModifier": 0
      },
      {
        "id": "s2",
        "name": "Large",
        "priceModifier": 14
      }
    ],
    "addons": [
      {
        "id": "add-1",
        "name": "Extra Melted Cheddar",
        "price": 4
      },
      {
        "id": "add-2",
        "name": "Caramelized Onions",
        "price": 3
      }
    ]
  },
  {
    "id": "prod-3",
    "name": "Grilled Suya Chicken Wrap",
    "category": "Wraps",
    "description": "Spiced northern Ghanaian suya chicken breast, shredded cabbage, tomato salsa, creamy garlic dressing in a toasted tortilla.",
    "base_price": 38,
    "image_url": "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=600&q=80",
    "calories": 650,
    "is_available": 1,
    "sizes": [
      {
        "id": "s1",
        "name": "Regular",
        "priceModifier": 0
      },
      {
        "id": "s2",
        "name": "Large",
        "priceModifier": 12
      }
    ],
    "addons": [
      {
        "id": "add-avocado",
        "name": "Fresh Avocado Slice",
        "price": 6
      },
      {
        "id": "add-cheese",
        "name": "Extra Mozzarella",
        "price": 5
      },
      {
        "id": "add-shito",
        "name": "Extra Suya Yaji Spice",
        "price": 3
      }
    ]
  },
  {
    "id": "prod-4",
    "name": "Tender Beef & Kelewele Wrap",
    "category": "Wraps",
    "description": "Slow-braised spiced beef chunks paired with sweet spicy kelewele plantains, red onions and shito mayo.",
    "base_price": 42,
    "image_url": "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=600&q=80",
    "calories": 650,
    "is_available": 1,
    "sizes": [
      {
        "id": "s1",
        "name": "Regular",
        "priceModifier": 0
      },
      {
        "id": "s2",
        "name": "Large",
        "priceModifier": 14
      }
    ],
    "addons": [
      {
        "id": "add-1",
        "name": "Extra Beef",
        "price": 10
      },
      {
        "id": "add-2",
        "name": "Extra Kelewele",
        "price": 7
      }
    ]
  },
  {
    "id": "prod-5",
    "name": "Truffle Parmesan Loaded Fries",
    "category": "Sides",
    "description": "Hand-cut russet potatoes tossed in aromatic white truffle oil, grated parmesan and fresh parsley.",
    "base_price": 25,
    "image_url": "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=600&q=80",
    "calories": 650,
    "is_available": 1,
    "sizes": [
      {
        "id": "s1",
        "name": "Regular",
        "priceModifier": 0
      },
      {
        "id": "s2",
        "name": "Large",
        "priceModifier": 10
      }
    ],
    "addons": [
      {
        "id": "add-bacon",
        "name": "Crispy Bacon Bits",
        "price": 6
      },
      {
        "id": "add-dip",
        "name": "Truffle Mayo Dip",
        "price": 4
      }
    ]
  },
  {
    "id": "prod-6",
    "name": "Crispy Spiced Kelewele",
    "category": "Sides",
    "description": "Golden fried ripe plantain cubes marinated with crushed ginger, calabash nutmeg, and red pepper.",
    "base_price": 18,
    "image_url": "https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?auto=format&fit=crop&w=600&q=80",
    "calories": 650,
    "is_available": 1,
    "sizes": [
      {
        "id": "s1",
        "name": "Regular",
        "priceModifier": 0
      },
      {
        "id": "s2",
        "name": "Large",
        "priceModifier": 8
      }
    ],
    "addons": [
      {
        "id": "add-peanuts",
        "name": "Roasted Peanuts",
        "price": 3
      }
    ]
  },
  {
    "id": "prod-7",
    "name": "Craft Hibiscus Sobolo Cooler",
    "category": "Drinks",
    "description": "Cold-brewed organic hibiscus flowers, crushed ginger, black cloves, sweetened with raw honey & pineapple.",
    "base_price": 14,
    "image_url": "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80",
    "calories": 650,
    "is_available": 1,
    "sizes": [
      {
        "id": "s1",
        "name": "Regular",
        "priceModifier": 0
      },
      {
        "id": "s2",
        "name": "Large",
        "priceModifier": 5
      }
    ],
    "addons": [
      {
        "id": "add-mint",
        "name": "Fresh Mint & Lime",
        "price": 2
      }
    ]
  },
  {
    "id": "prod-8",
    "name": "Tropical Mango Passion Smoothie",
    "category": "Smoothies",
    "description": "Pure blend of ripe Ghanaian mangoes, passion fruit pulp, Greek yoghurt and a touch of wild honey.",
    "base_price": 22,
    "image_url": "https://images.unsplash.com/photo-1505252585461-04db1eb84625?auto=format&fit=crop&w=600&q=80",
    "calories": 650,
    "is_available": 1,
    "sizes": [
      {
        "id": "s1",
        "name": "Regular",
        "priceModifier": 0
      },
      {
        "id": "s2",
        "name": "Large",
        "priceModifier": 6
      }
    ],
    "addons": [
      {
        "id": "add-chia",
        "name": "Chia Seeds",
        "price": 3
      },
      {
        "id": "add-protein",
        "name": "Whey Protein Scoop",
        "price": 8
      }
    ]
  }
];
