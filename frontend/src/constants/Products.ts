import { ImageSourcePropType } from 'react-native';

const placeholder = require('../../assets/images/placeholder.png');
const electronics = require('../../assets/images/electronics.png');
const clothing = require('../../assets/images/clothing.png');
const accessories = require('../../assets/images/accessories.png');
const homeKitchen = require('../../assets/images/home-kitchen.png');
const sports = require('../../assets/images/sports.png');
const iphone16Pro = require('../../assets/images/iphone-16-pro.png');
const samsungGalaxyS24Ultra = require('../../assets/images/samsung-galaxy-s24-ultra.png');
const macbookAirM3 = require('../../assets/images/macbook-air-m3.png');
const nikeAirMax90 = require('../../assets/images/nike-air-max-90.png');
const levis501OriginalJeans = require('../../assets/images/levis-501-original-jeans.png');
const adidasOriginalsHoodie = require('../../assets/images/adidas-originals-hoodie.png');
const airpodsPro2ndGeneration = require('../../assets/images/airpods-pro-2nd-generation.png');
const appleWatchUltra2 = require('../../assets/images/apple-watch-ultra-2.png');
const rayBanClassicAviatorRb3025 = require('../../assets/images/ray-ban-classic-aviator-rb3025.png');
const dysonV15Detect = require('../../assets/images/dyson-v15-detect.png');
const nespressoVertuoNext = require('../../assets/images/nespresso-vertuo-next.png');
const premiumYogaMat = require('../../assets/images/premium-yoga-mat.png');
const tshirt = require('../../assets/images/tshirt.png');
const laptop = require('../../assets/images/laptop.png');
const shoes = require('../../assets/images/shoes.png');

export interface Category {
  id: string;
  title: string;
  image?: ImageSourcePropType;
}

export interface Product {
  id: string;
  name: string;
  price: string;
  priceNum: number;
  image: ImageSourcePropType;
  images: ImageSourcePropType[];
  category: string;
  description: string;
  rating: number;
  stock: number;
  brand: string;
}

export const categories: Category[] = [
  { id: '1', title: 'Electronics', image: electronics },
  { id: '2', title: 'Clothing', image: clothing },
  { id: '3', title: 'Accessories', image: accessories },
  { id: '4', title: 'Home', image: homeKitchen },
  { id: '5', title: 'Sports', image: sports },
];

export const products: Product[] = [
  {
    id: 'p1',
    name: 'iPhone 16 Pro',
    price: '$999',
    priceNum: 999,
    image: iphone16Pro,
    images: [iphone16Pro, iphone16Pro, iphone16Pro],
    category: 'Electronics',
    description:
      'The iPhone 16 Pro features a stunning 6.3-inch Super Retina XDR display, A18 Pro chip for unmatched performance, a 48MP camera system with advanced computational photography, and all-day battery life. Built with titanium for exceptional durability and a premium feel.',
    rating: 4.8,
    stock: 16,
    brand: 'Apple',
  },
  {
    id: 'p2',
    name: 'Samsung Galaxy S24 Ultra',
    price: '$849',
    priceNum: 849,
    image: samsungGalaxyS24Ultra,
    images: [samsungGalaxyS24Ultra, samsungGalaxyS24Ultra],
    category: 'Electronics',
    description:
      'Samsung Galaxy S24 Ultra brings Galaxy AI to the forefront with Circle to Search, Live Translate, and Chat Assist. It features a 6.8-inch Dynamic AMOLED display, Snapdragon 8 Gen 3 processor, 200MP camera, and built-in S Pen for precision tasks.',
    rating: 4.7,
    stock: 22,
    brand: 'Samsung',
  },
  {
    id: 'p3',
    name: 'MacBook Air M3',
    price: '$1,199',
    priceNum: 1199,
    image: macbookAirM3,
    images: [macbookAirM3],
    category: 'Electronics',
    description:
      'MacBook Air with M3 chip delivers exceptional performance in an impossibly thin design. Features a 13.6-inch Liquid Retina display, up to 18 hours of battery life, 8GB unified memory, and a fanless architecture for silent operation.',
    rating: 4.9,
    stock: 8,
    brand: 'Apple',
  },
  {
    id: 'p4',
    name: 'Nike Air Max 90',
    price: '$130',
    priceNum: 130,
    image: nikeAirMax90,
    images: [nikeAirMax90, nikeAirMax90],
    category: 'Clothing',
    description:
      'The Nike Air Max 90 stays true to its OG running roots with the iconic Waffle outsole, stitched overlays and classic TPU details. Available in a fresh colorway, it features visible Air cushioning for lasting comfort and a timeless look.',
    rating: 4.5,
    stock: 40,
    brand: 'Nike',
  },
  {
    id: 'p5',
    name: "Levi's 501 Original Jeans",
    price: '$69',
    priceNum: 69,
    image: levis501OriginalJeans,
    images: [levis501OriginalJeans],
    category: 'Clothing',
    description:
      'The original jean since 1873. The 501 Original Fit Jeans are the blueprint for all jeans to follow. Featuring a button fly, straight leg, and sits at the waist for a classic look that never goes out of style.',
    rating: 4.4,
    stock: 50,
    brand: "Levi's",
  },
  {
    id: 'p6',
    name: 'Adidas Originals Hoodie',
    price: '$85',
    priceNum: 85,
    image: adidasOriginalsHoodie,
    images: [
      adidasOriginalsHoodie,
      adidasOriginalsHoodie,
      adidasOriginalsHoodie,
    ],
    category: 'Clothing',
    description:
      'Stay cozy in this adidas Originals hoodie made from soft cotton-blend fleece. Features a kangaroo pocket, adjustable drawcord hood, and the iconic Trefoil logo on the chest for authentic street style.',
    rating: 4.3,
    stock: 42,
    brand: 'Adidas',
  },
  {
    id: 'p7',
    name: 'AirPods Pro 2nd Gen',
    price: '$249',
    priceNum: 249,
    image: airpodsPro2ndGeneration,
    images: [airpodsPro2ndGeneration, airpodsPro2ndGeneration],
    category: 'Accessories',
    description:
      'AirPods Pro 2nd Generation feature the H2 chip for smarter noise cancellation, Adaptive Transparency, and Personalized Spatial Audio. Includes four pairs of silicone tips for a customizable fit and up to 6 hours of listening time.',
    rating: 4.7,
    stock: 28,
    brand: 'Apple',
  },
  {
    id: 'p8',
    name: 'Apple Watch Ultra 2',
    price: '$799',
    priceNum: 799,
    image: appleWatchUltra2,
    images: [appleWatchUltra2],
    category: 'Accessories',
    description:
      'Apple Watch Ultra 2 features the brightest Apple display ever, precision dual-frequency GPS, and up to 36 hours of battery life. Built for endurance athletes, outdoor adventurers, and water sports enthusiasts with a rugged titanium design.',
    rating: 4.8,
    stock: 10,
    brand: 'Apple',
  },
  {
    id: 'p9',
    name: 'Ray-Ban Classic Aviator',
    price: '$159',
    priceNum: 159,
    image: rayBanClassicAviatorRb3025,
    images: [rayBanClassicAviatorRb3025, rayBanClassicAviatorRb3025],
    category: 'Accessories',
    description:
      'The Ray-Ban Classic Aviator is the most iconic style in the history of sunglasses. Features a timeless gold frame, crystal green lenses, and a teardrop shape that has defined cool for decades. 100% UV protection.',
    rating: 4.6,
    stock: 18,
    brand: 'Ray-Ban',
  },
  {
    id: 'p10',
    name: 'Dyson V15 Detect Vacuum',
    price: '$749',
    priceNum: 749,
    image: dysonV15Detect,
    images: [dysonV15Detect, dysonV15Detect, dysonV15Detect],
    category: 'Home',
    description:
      'Dyson V15 Detect features a laser that reveals microscopic dust invisible to the naked eye. The piezo sensor counts and sizes particles 600 times per second, adapting suction power automatically. Up to 60 minutes of run time.',
    rating: 4.6,
    stock: 5,
    brand: 'Dyson',
  },
  {
    id: 'p11',
    name: 'Nespresso Vertuo Next',
    price: '$199',
    priceNum: 199,
    image: nespressoVertuoNext,
    images: [nespressoVertuoNext],
    category: 'Home',
    description:
      'Nespresso Vertuo Next uses Centrifusion technology to brew 5 cup sizes from espresso to alto. Simply insert a capsule and press a button for perfect coffee every time. Features a compact design ideal for small kitchens.',
    rating: 4.3,
    stock: 12,
    brand: 'Nespresso',
  },
  {
    id: 'p12',
    name: 'Premium Yoga Mat',
    price: '$35',
    priceNum: 35,
    image: premiumYogaMat,
    images: [premiumYogaMat, premiumYogaMat],
    category: 'Sports',
    description:
      'This premium 6mm yoga mat provides excellent cushioning and joint support for all types of yoga and floor exercises. Made from eco-friendly TPE material, it features a non-slip textured surface on both sides and includes a carrying strap.',
    rating: 4.2,
    stock: 60,
    brand: 'ProGear',
  },
  {
    id: 'p13',
    name: 'T-shirt',
    price: '$49',
    priceNum: 49,
    image: tshirt,
    images: [tshirt],
    category: 'Clothing',
    description:
      'A comfortable and stylish t-shirt made from high-quality fabric. Perfect for everyday wear or layering.',
    rating: 4.1,
    stock: 40,
    brand: 'Generic',
  },
  {
    id: 'p14',
    name: 'Laptop',
    price: '$999',
    priceNum: 999,
    image: laptop,
    images: [laptop],
    category: 'Electronics',
    description:
      'A powerful and versatile laptop perfect for work and play. Features a high-performance processor, ample storage, and a stunning display.',
    rating: 3.9,
    stock: 15,
    brand: 'Generic',
  },
  {
    id: 'p15',
    name: 'Shoes',
    price: '$79',
    priceNum: 79,
    image: shoes,
    images: [shoes],
    category: 'Clothing',
    description:
      'Stylish and comfortable shoes perfect for everyday wear. Features a durable sole and breathable upper material.',
    rating: 4.2,
    stock: 25,
    brand: 'Generic',
  },
  {
    id: 'p16',
    name: 'Wireless Headphones Pro',
    price: '$59.99',
    priceNum: 59.99,
    image: placeholder,
    images: [placeholder],
    category: 'Electronics',
    description:
      'High-quality wireless headphones with noise cancellation and 30-hour battery life.',
    rating: 4.3,
    stock: 45,
    brand: 'AudioTech',
  },
  {
    id: 'p17',
    name: 'Smart Watch Ultra',
    price: '$199.99',
    priceNum: 199.99,
    image: placeholder,
    images: [placeholder],
    category: 'Electronics',
    description:
      'Advanced smartwatch with health tracking, GPS, and AMOLED display.',
    rating: 4.4,
    stock: 12,
    brand: 'FitTech',
  },
  {
    id: 'p18',
    name: 'Portable Bluetooth Speaker',
    price: '$39.99',
    priceNum: 39.99,
    image: placeholder,
    images: [placeholder],
    category: 'Electronics',
    description: 'Waterproof portable speaker with 360-degree sound.',
    rating: 4.1,
    stock: 88,
    brand: 'SoundWave',
  },
  {
    id: 'p19',
    name: 'USB-C Fast Charger',
    price: '$19.99',
    priceNum: 19.99,
    image: placeholder,
    images: [placeholder],
    category: 'Electronics',
    description: '65W GaN fast charger compatible with all USB-C devices.',
    rating: 4.5,
    stock: 150,
    brand: 'PowerTech',
  },
  {
    id: 'p20',
    name: 'Mechanical Keyboard RGB',
    price: '$79.99',
    priceNum: 79.99,
    image: placeholder,
    images: [placeholder],
    category: 'Electronics',
    description: 'Tactile mechanical keyboard with customizable RGB lighting.',
    rating: 4.6,
    stock: 0,
    brand: 'KeyMaster',
  },
  {
    id: 'p21',
    name: 'Running Shoes Elite',
    price: '$149',
    priceNum: 149,
    image: placeholder,
    images: [placeholder],
    category: 'Sports',
    description:
      'Professional running shoes with responsive cushioning and breathable mesh upper.',
    rating: 4.7,
    stock: 30,
    brand: 'RunFast',
  },
  {
    id: 'p22',
    name: 'Cotton Polo Shirt',
    price: '$39',
    priceNum: 39,
    image: placeholder,
    images: [placeholder],
    category: 'Clothing',
    description:
      'Classic cotton polo shirt with a comfortable fit. Available in multiple colors.',
    rating: 4.2,
    stock: 55,
    brand: 'StyleCo',
  },
  {
    id: 'p23',
    name: 'Digital Fitness Scale',
    price: '$49',
    priceNum: 49,
    image: placeholder,
    images: [placeholder],
    category: 'Home',
    description:
      'Smart digital scale with body composition analysis and app connectivity.',
    rating: 4.3,
    stock: 20,
    brand: 'HealthMate',
  },
  {
    id: 'p24',
    name: 'Stainless Steel Water Bottle',
    price: '$24',
    priceNum: 24,
    image: placeholder,
    images: [placeholder],
    category: 'Sports',
    description:
      'Insulated stainless steel water bottle keeps drinks cold for 24 hours.',
    rating: 4.5,
    stock: 100,
    brand: 'HydroLife',
  },
  {
    id: 'p25',
    name: 'Bluetooth Earbuds',
    price: '$89',
    priceNum: 89,
    image: placeholder,
    images: [placeholder],
    category: 'Accessories',
    description:
      'True wireless earbuds with deep bass and crystal-clear calls.',
    rating: 4.0,
    stock: 38,
    brand: 'SoundPod',
  },
  {
    id: 'p26',
    name: 'Smart LED Desk Lamp',
    price: '$45',
    priceNum: 45,
    image: placeholder,
    images: [placeholder],
    category: 'Home',
    description:
      'Dimmable LED desk lamp with wireless charging base and USB port.',
    rating: 4.4,
    stock: 22,
    brand: 'LumiSmart',
  },
  {
    id: 'p27',
    name: 'Resistance Band Set',
    price: '$29',
    priceNum: 29,
    image: placeholder,
    images: [placeholder],
    category: 'Sports',
    description:
      'Set of 5 resistance bands with different resistance levels for full-body workouts.',
    rating: 4.6,
    stock: 70,
    brand: 'FitGear',
  },
  {
    id: 'p28',
    name: 'Denim Jacket',
    price: '$79',
    priceNum: 79,
    image: placeholder,
    images: [placeholder],
    category: 'Clothing',
    description:
      'Classic denim jacket with a modern slim fit. Perfect for layering.',
    rating: 4.3,
    stock: 18,
    brand: 'UrbanWear',
  },
  {
    id: 'p29',
    name: 'Wireless Mouse',
    price: '$34',
    priceNum: 34,
    image: placeholder,
    images: [placeholder],
    category: 'Accessories',
    description:
      'Ergonomic wireless mouse with precision tracking and long battery life.',
    rating: 4.2,
    stock: 65,
    brand: 'ClickTech',
  },
  {
    id: 'p30',
    name: 'Coffee Maker',
    price: '$129',
    priceNum: 129,
    image: placeholder,
    images: [placeholder],
    category: 'Home',
    description:
      'Programmable coffee maker with thermal carafe and auto-brew feature.',
    rating: 4.5,
    stock: 14,
    brand: 'BrewMaster',
  },
];
