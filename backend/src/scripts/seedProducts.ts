import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import cloudinary from '../config/cloudinary';
import { hashPassword } from '../utils/auth';
import { User } from '../models/User';
import { Product } from '../models/Product';
import { Category } from '../models/Category';

const ASSETS_DIR = path.resolve(__dirname, '../../../frontend/assets/images');

const SEED_SELLER_EMAIL = 'seed-seller@smartmart.dev';
const SEED_SELLER_PASSWORD = 'SeedSeller#2026';

const generateSlug = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

interface CategorySeed {
  name: string;
  image: string;
}

const CATEGORY_SEED: CategorySeed[] = [
  { name: 'Electronics', image: 'electronics.png' },
  { name: 'Clothing', image: 'clothing.png' },
  { name: 'Accessories', image: 'accessories.png' },
  { name: 'Home', image: 'home-kitchen.png' },
  { name: 'Sports', image: 'sports.png' },
];

interface ProductSeed {
  name: string;
  price: number;
  category: string;
  brand: string;
  description: string;
  stock: number;
  rating: number;
  images: string[];
}

const PRODUCT_SEED: ProductSeed[] = [
  {
    name: 'iPhone 16 Pro',
    price: 999,
    category: 'Electronics',
    brand: 'Apple',
    description:
      'The iPhone 16 Pro features a stunning 6.3-inch Super Retina XDR display, A18 Pro chip for unmatched performance, a 48MP camera system with advanced computational photography, and all-day battery life. Built with titanium for exceptional durability and a premium feel.',
    stock: 16,
    rating: 4.8,
    images: ['iphone-16-pro.png'],
  },
  {
    name: 'Samsung Galaxy S24 Ultra',
    price: 849,
    category: 'Electronics',
    brand: 'Samsung',
    description:
      'Samsung Galaxy S24 Ultra brings Galaxy AI to the forefront with Circle to Search, Live Translate, and Chat Assist. It features a 6.8-inch Dynamic AMOLED display, Snapdragon 8 Gen 3 processor, 200MP camera, and built-in S Pen for precision tasks.',
    stock: 22,
    rating: 4.7,
    images: ['samsung-galaxy-s24-ultra.png'],
  },
  {
    name: 'MacBook Air M3',
    price: 1199,
    category: 'Electronics',
    brand: 'Apple',
    description:
      'MacBook Air with M3 chip delivers exceptional performance in an impossibly thin design. Features a 13.6-inch Liquid Retina display, up to 18 hours of battery life, 8GB unified memory, and a fanless architecture for silent operation.',
    stock: 8,
    rating: 4.9,
    images: ['macbook-air-m3.png'],
  },
  {
    name: 'Nike Air Max 90',
    price: 130,
    category: 'Clothing',
    brand: 'Nike',
    description:
      'The Nike Air Max 90 stays true to its OG running roots with the iconic Waffle outsole, stitched overlays and classic TPU details. Available in a fresh colorway, it features visible Air cushioning for lasting comfort and a timeless look.',
    stock: 40,
    rating: 4.5,
    images: ['nike-air-max-90.png'],
  },
  {
    name: "Levi's 501 Original Jeans",
    price: 69,
    category: 'Clothing',
    brand: "Levi's",
    description:
      'The original jean since 1873. The 501 Original Fit Jeans are the blueprint for all jeans to follow. Featuring a button fly, straight leg, and sits at the waist for a classic look that never goes out of style.',
    stock: 50,
    rating: 4.4,
    images: ['levis-501-original-jeans.png'],
  },
  {
    name: 'Adidas Originals Hoodie',
    price: 85,
    category: 'Clothing',
    brand: 'Adidas',
    description:
      'Stay cozy in this adidas Originals hoodie made from soft cotton-blend fleece. Features a kangaroo pocket, adjustable drawcord hood, and the iconic Trefoil logo on the chest for authentic street style.',
    stock: 42,
    rating: 4.3,
    images: ['adidas-originals-hoodie.png'],
  },
  {
    name: 'AirPods Pro 2nd Gen',
    price: 249,
    category: 'Accessories',
    brand: 'Apple',
    description:
      'AirPods Pro 2nd Generation feature the H2 chip for smarter noise cancellation, Adaptive Transparency, and Personalized Spatial Audio. Includes four pairs of silicone tips for a customizable fit and up to 6 hours of listening time.',
    stock: 28,
    rating: 4.7,
    images: ['airpods-pro-2nd-generation.png'],
  },
  {
    name: 'Apple Watch Ultra 2',
    price: 799,
    category: 'Accessories',
    brand: 'Apple',
    description:
      'Apple Watch Ultra 2 features the brightest Apple display ever, precision dual-frequency GPS, and up to 36 hours of battery life. Built for endurance athletes, outdoor adventurers, and water sports enthusiasts with a rugged titanium design.',
    stock: 10,
    rating: 4.8,
    images: ['apple-watch-ultra-2.png'],
  },
  {
    name: 'Ray-Ban Classic Aviator',
    price: 159,
    category: 'Accessories',
    brand: 'Ray-Ban',
    description:
      'The Ray-Ban Classic Aviator is the most iconic style in the history of sunglasses. Features a timeless gold frame, crystal green lenses, and a teardrop shape that has defined cool for decades. 100% UV protection.',
    stock: 18,
    rating: 4.6,
    images: ['ray-ban-classic-aviator-rb3025.png'],
  },
  {
    name: 'Dyson V15 Detect Vacuum',
    price: 749,
    category: 'Home',
    brand: 'Dyson',
    description:
      'Dyson V15 Detect features a laser that reveals microscopic dust invisible to the naked eye. The piezo sensor counts and sizes particles 600 times per second, adapting suction power automatically. Up to 60 minutes of run time.',
    stock: 5,
    rating: 4.6,
    images: ['dyson-v15-detect.png'],
  },
  {
    name: 'Nespresso Vertuo Next',
    price: 199,
    category: 'Home',
    brand: 'Nespresso',
    description:
      'Nespresso Vertuo Next uses Centrifusion technology to brew 5 cup sizes from espresso to alto. Simply insert a capsule and press a button for perfect coffee every time. Features a compact design ideal for small kitchens.',
    stock: 12,
    rating: 4.3,
    images: ['nespresso-vertuo-next.png'],
  },
  {
    name: 'Premium Yoga Mat',
    price: 35,
    category: 'Sports',
    brand: 'ProGear',
    description:
      'This premium 6mm yoga mat provides excellent cushioning and joint support for all types of yoga and floor exercises. Made from eco-friendly TPE material, it features a non-slip textured surface on both sides and includes a carrying strap.',
    stock: 60,
    rating: 4.2,
    images: ['premium-yoga-mat.png'],
  },
  {
    name: 'T-shirt',
    price: 49,
    category: 'Clothing',
    brand: 'Generic',
    description:
      'A comfortable and stylish t-shirt made from high-quality fabric. Perfect for everyday wear or layering.',
    stock: 40,
    rating: 4.1,
    images: ['tshirt.png'],
  },
  {
    name: 'Laptop',
    price: 999,
    category: 'Electronics',
    brand: 'Generic',
    description:
      'A powerful and versatile laptop perfect for work and play. Features a high-performance processor, ample storage, and a stunning display.',
    stock: 15,
    rating: 3.9,
    images: ['laptop.png'],
  },
  {
    name: 'Shoes',
    price: 79,
    category: 'Clothing',
    brand: 'Generic',
    description:
      'Stylish and comfortable shoes perfect for everyday wear. Features a durable sole and breathable upper material.',
    stock: 25,
    rating: 4.2,
    images: ['shoes.png'],
  },
  {
    name: 'Wireless Headphones Pro',
    price: 59.99,
    category: 'Electronics',
    brand: 'AudioTech',
    description:
      'High-quality wireless headphones with noise cancellation and 30-hour battery life.',
    stock: 45,
    rating: 4.3,
    images: [
      'wireless-headphones-pro-1.png',
      'wireless-headphones-pro-2.png',
      'wireless-headphones-pro-3.png',
    ],
  },
  {
    name: 'Smart Watch Ultra',
    price: 199.99,
    category: 'Electronics',
    brand: 'FitTech',
    description:
      'Advanced smartwatch with health tracking, GPS, and AMOLED display.',
    stock: 12,
    rating: 4.4,
    images: ['smart-watch-ultra-1.png', 'smart-watch-ultra-2.png', 'smart-watch-ultra-3.png'],
  },
  {
    name: 'Portable Bluetooth Speaker',
    price: 39.99,
    category: 'Electronics',
    brand: 'SoundWave',
    description: 'Waterproof portable speaker with 360-degree sound.',
    stock: 88,
    rating: 4.1,
    images: [
      'portable-bluetooth-speaker-1.png',
      'portable-bluetooth-speaker-2.png',
      'portable-bluetooth-speaker-3.png',
    ],
  },
  {
    name: 'USB-C Fast Charger',
    price: 19.99,
    category: 'Electronics',
    brand: 'PowerTech',
    description: '65W GaN fast charger compatible with all USB-C devices.',
    stock: 150,
    rating: 4.5,
    images: ['usb-c-fast-charger-1.png', 'usb-c-fast-charger-2.png', 'usb-c-fast-charger-3.png'],
  },
  {
    name: 'Mechanical Keyboard RGB',
    price: 79.99,
    category: 'Electronics',
    brand: 'KeyMaster',
    description: 'Tactile mechanical keyboard with customizable RGB lighting.',
    stock: 0,
    rating: 4.6,
    images: [
      'mechanical-keyboard-rgb-1.png',
      'mechanical-keyboard-rgb-2.png',
      'mechanical-keyboard-rgb-3.png',
    ],
  },
  {
    name: 'Running Shoes Elite',
    price: 149,
    category: 'Sports',
    brand: 'RunFast',
    description:
      'Professional running shoes with responsive cushioning and breathable mesh upper.',
    stock: 30,
    rating: 4.7,
    images: ['running-shoes-elite-1.png', 'running-shoes-elite-2.png'],
  },
  {
    name: 'Cotton Polo Shirt',
    price: 39,
    category: 'Clothing',
    brand: 'StyleCo',
    description:
      'Classic cotton polo shirt with a comfortable fit. Available in multiple colors.',
    stock: 55,
    rating: 4.2,
    images: ['cotton-polo-shirt-1.png', 'cotton-polo-shirt-2.png'],
  },
  {
    name: 'Digital Fitness Scale',
    price: 49,
    category: 'Home',
    brand: 'HealthMate',
    description:
      'Smart digital scale with body composition analysis and app connectivity.',
    stock: 20,
    rating: 4.3,
    images: [
      'digital-fitness-scale-1.png',
      'digital-fitness-scale-2.png',
      'digital-fitness-scale-3.png',
    ],
  },
  {
    name: 'Stainless Steel Water Bottle',
    price: 24,
    category: 'Sports',
    brand: 'HydroLife',
    description:
      'Insulated stainless steel water bottle keeps drinks cold for 24 hours.',
    stock: 100,
    rating: 4.5,
    images: ['stainless-steel-water-bottle-1.png'],
  },
  {
    name: 'Bluetooth Earbuds',
    price: 89,
    category: 'Accessories',
    brand: 'SoundPod',
    description: 'True wireless earbuds with deep bass and crystal-clear calls.',
    stock: 38,
    rating: 4.0,
    images: ['bluetooth-earbuds-1.png', 'bluetooth-earbuds-2.png'],
  },
  {
    name: 'Smart LED Desk Lamp',
    price: 45,
    category: 'Home',
    brand: 'LumiSmart',
    description:
      'Dimmable LED desk lamp with wireless charging base and USB port.',
    stock: 22,
    rating: 4.4,
    images: ['smart-led-desk-lamp-1.png', 'smart-led-desk-lamp-2.png'],
  },
  {
    name: 'Resistance Band Set',
    price: 29,
    category: 'Sports',
    brand: 'FitGear',
    description:
      'Set of 5 resistance bands with different resistance levels for full-body workouts.',
    stock: 70,
    rating: 4.6,
    images: [
      'resistance-band-set-1.png',
      'resistance-band-set-2.png',
      'resistance-band-set-3.png',
    ],
  },
  {
    name: 'Denim Jacket',
    price: 79,
    category: 'Clothing',
    brand: 'UrbanWear',
    description: 'Classic denim jacket with a modern slim fit. Perfect for layering.',
    stock: 18,
    rating: 4.3,
    images: ['denim-jacket-1.png', 'denim-jacket-2.png', 'denim-jacket-3.png'],
  },
  {
    name: 'Wireless Mouse',
    price: 34,
    category: 'Accessories',
    brand: 'ClickTech',
    description:
      'Ergonomic wireless mouse with precision tracking and long battery life.',
    stock: 65,
    rating: 4.2,
    images: ['wireless-mouse-1.png', 'wireless-mouse-2.png', 'wireless-mouse-3.png'],
  },
  {
    name: 'Coffee Maker',
    price: 129,
    category: 'Home',
    brand: 'BrewMaster',
    description:
      'Programmable coffee maker with thermal carafe and auto-brew feature.',
    stock: 14,
    rating: 4.5,
    images: ['coffee-maker-1.png', 'coffee-maker-2.png', 'coffee-maker-3.png'],
  },
];

const uploadImage = async (filename: string, folder: string): Promise<string> => {
  const filePath = path.join(ASSETS_DIR, filename);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Image not found: ${filePath}`);
  }
  const result = await cloudinary.uploader.upload(filePath, {
    resource_type: 'image',
    folder,
  });
  return result.secure_url;
};

const uploadProductImage = async (
  filename: string,
  folder: string,
): Promise<{ url: string; publicId: string }> => {
  const filePath = path.join(ASSETS_DIR, filename);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Image not found: ${filePath}`);
  }
  const result = await cloudinary.uploader.upload(filePath, {
    resource_type: 'image',
    folder,
  });
  return { url: result.secure_url, publicId: result.public_id };
};

const ensureSeedSeller = async () => {
  let seller = await User.findOne({ email: SEED_SELLER_EMAIL });
  if (seller) {
    console.log(`Using existing seed seller: ${seller.email}`);
    return seller;
  }

  seller = await User.create({
    email: SEED_SELLER_EMAIL,
    password: await hashPassword(SEED_SELLER_PASSWORD),
    firstName: 'SmartMart',
    lastName: 'Store',
    phone: '0000000000',
    role: 'seller',
    status: 'active',
    isEmailVerified: true,
  });
  console.log(`Created seed seller: ${seller.email} (password: ${SEED_SELLER_PASSWORD})`);
  return seller;
};

const seedCategories = async (): Promise<void> => {
  for (const cat of CATEGORY_SEED) {
    const slug = generateSlug(cat.name);
    const existing = await Category.findOne({ slug });
    if (existing) {
      console.log(`Category already exists, skipping: ${cat.name}`);
      continue;
    }
    const imageUrl = await uploadImage(cat.image, 'smartmart/categories');
    await Category.create({ name: cat.name, slug, image: imageUrl, isActive: true });
    console.log(`Created category: ${cat.name}`);
  }
};

const seedProducts = async (sellerId: mongoose.Types.ObjectId): Promise<void> => {
  let created = 0;
  let skipped = 0;

  for (const p of PRODUCT_SEED) {
    const slug = generateSlug(p.name);
    const existing = await Product.findOne({ slug });
    if (existing) {
      console.log(`Product already exists, skipping: ${p.name}`);
      skipped += 1;
      continue;
    }

    const images = await Promise.all(
      p.images.map((filename) => uploadProductImage(filename, 'smartmart/products')),
    );

    const sku = `SEED-${p.name.substring(0, 3).toUpperCase()}-${slug.slice(-6)}`;

    await Product.create({
      name: p.name,
      slug,
      description: p.description,
      brand: p.brand,
      category: p.category,
      price: p.price,
      stock: p.stock,
      images,
      sellerId,
      sku,
      status: p.stock === 0 ? 'out_of_stock' : 'active',
      isFeatured: false,
      tags: [],
      rating: p.rating,
    });
    console.log(`Created product: ${p.name} (${images.length} image${images.length === 1 ? '' : 's'})`);
    created += 1;
  }

  console.log(`\nProducts: ${created} created, ${skipped} skipped (already existed).`);
};

const run = async (): Promise<void> => {
  await connectDB();

  const seller = await ensureSeedSeller();
  await seedCategories();
  await seedProducts(seller._id as mongoose.Types.ObjectId);

  await mongoose.disconnect();
  console.log('Done.');
  process.exit(0);
};

run().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
