import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app';
import { Product } from '../models/Product';

const productData = {
  name: 'Test Product',
  slug: 'test-product',
  description: 'A product for testing',
  price: 29.99,
  costPrice: 15,
  retailPrice: 29.99,
  category: new mongoose.Types.ObjectId().toString(),
  stock: 100,
  status: 'active',
  images: [{ url: 'https://example.com/img.jpg', publicId: 'test/img' }],
  brand: 'TestBrand',
  sku: 'TST-001',
  sellerId: new mongoose.Types.ObjectId(),
};

beforeAll(async () => {
  await mongoose.connection.dropDatabase();
});

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

describe('GET /products', () => {
  it('returns empty array when no products exist', async () => {
    const res = await request(app).get('/products').expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.products).toEqual([]);
    expect(res.body.data.pagination.total).toBe(0);
  });

  it('returns seeded products', async () => {
    await Product.create([
      productData,
      { ...productData, name: 'Second', slug: 'second', sku: 'TST-002' },
    ]);

    const res = await request(app).get('/products').expect(200);

    expect(res.body.data.products).toHaveLength(2);
    expect(res.body.data.pagination.total).toBe(2);
  });

  it('filters by category', async () => {
    const catA = new mongoose.Types.ObjectId().toString();
    const catB = new mongoose.Types.ObjectId().toString();
    await Product.create([
      { ...productData, category: catA, slug: 'prod-a', sku: 'TST-A01' },
      { ...productData, category: catB, slug: 'prod-b', sku: 'TST-B01' },
    ]);

    const res = await request(app).get(`/products?category=${catA}`).expect(200);

    expect(res.body.data.products).toHaveLength(1);
    expect(res.body.data.products[0].category).toBe(catA);
  });

  it('filters by price range', async () => {
    await Product.create([
      { ...productData, name: 'Cheap', price: 5, slug: 'cheap', sku: 'TST-C01' },
      { ...productData, name: 'Mid', price: 25, slug: 'mid', sku: 'TST-M01' },
      { ...productData, name: 'Pricey', price: 100, slug: 'pricey', sku: 'TST-P01' },
    ]);

    const res = await request(app).get('/products?minPrice=10&maxPrice=50').expect(200);

    expect(res.body.data.products).toHaveLength(1);
    expect(res.body.data.products[0].name).toBe('Mid');
  });

  it('searches by name', async () => {
    await Product.create([
      { ...productData, name: 'Red Widget', slug: 'red-widget', sku: 'TST-R01' },
      { ...productData, name: 'Blue Gadget', slug: 'blue-gadget', sku: 'TST-B02' },
    ]);

    const res = await request(app).get('/products?search=widget').expect(200);

    expect(res.body.data.products).toHaveLength(1);
    expect(res.body.data.products[0].name).toBe('Red Widget');
  });

  it('paginates results', async () => {
    const products = Array.from({ length: 5 }, (_, i) => ({
      ...productData,
      name: `Product ${i}`,
      slug: `product-${i}`,
      sku: `TST-PG-${i}`,
    }));
    await Product.create(products);

    const res = await request(app).get('/products?page=1&limit=2').expect(200);

    expect(res.body.data.products).toHaveLength(2);
    expect(res.body.data.pagination.total).toBe(5);
    expect(res.body.data.pagination.pages).toBe(3);
  });
});

describe('GET /products/:id', () => {
  it('returns a product by id', async () => {
    const product = await Product.create(productData);

    const res = await request(app).get(`/products/${product._id}`).expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.product.name).toBe(productData.name);
  });

  it('returns 404 for non-existent id', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();

    const res = await request(app).get(`/products/${fakeId}`).expect(404);

    expect(res.body.success).toBe(false);
  });
});

describe('POST /products/track-search + GET /products/popular-searches', () => {
  it('surfaces a product after just a single matching search', async () => {
    await Product.create({
      ...productData,
      name: 'Widget Deluxe',
      slug: 'widget-deluxe',
      sku: 'TST-W01',
    });

    let res = await request(app).get('/products/popular-searches').expect(200);
    expect(res.body.data.products).toEqual([]);

    await request(app).post('/products/track-search').send({ query: 'Widget' }).expect(200);

    res = await request(app).get('/products/popular-searches').expect(200);
    expect(res.body.data.products).toHaveLength(1);
    expect(res.body.data.products[0].name).toBe('Widget Deluxe');
  });

  it('ranks a more-searched product above a less-searched one', async () => {
    await Product.create({
      ...productData,
      name: 'Gadget One',
      slug: 'gadget-one',
      sku: 'TST-G01',
    });
    await Product.create({
      ...productData,
      name: 'Gadget Two',
      slug: 'gadget-two',
      sku: 'TST-G02',
    });

    await request(app).post('/products/track-search').send({ query: 'Gadget Two' }).expect(200);
    for (let i = 0; i < 3; i++) {
      await request(app).post('/products/track-search').send({ query: 'Gadget One' }).expect(200);
    }

    const res = await request(app).get('/products/popular-searches').expect(200);
    const names = res.body.data.products.map((p: { name: string }) => p.name);
    expect(names.indexOf('Gadget One')).toBeLessThan(names.indexOf('Gadget Two'));
  });

  it('never tracks a search term that matches no product by name', async () => {
    await Product.create({
      ...productData,
      name: 'Real Product',
      slug: 'real-product',
      sku: 'TST-R99',
    });

    for (let i = 0; i < 25; i++) {
      await request(app).post('/products/track-search').send({ query: 'opop' }).expect(200);
    }

    const res = await request(app).get('/products/popular-searches').expect(200);
    expect(res.body.data.products).toEqual([]);
  });
});
