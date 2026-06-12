import { PrismaClient, OrderStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Clear existing data
  await prisma.refund.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.order.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.escalation.deleteMany();
  await prisma.customer.deleteMany();

  // ── Menu Items ───────────────────────────────────────────────────────────
  const menuItems = await prisma.menuItem.createMany({
    data: [
      {
        name: 'Margherita Classic',
        description: 'San Marzano tomato sauce, fresh mozzarella, basil, extra-virgin olive oil',
        price: 12.99,
        category: 'Classic Pizzas',
      },
      {
        name: 'Pepperoni Supreme',
        description: 'Double pepperoni, mozzarella, tomato sauce, oregano',
        price: 14.99,
        category: 'Classic Pizzas',
      },
      {
        name: 'BBQ Chicken Ranch',
        description: 'Grilled chicken, BBQ sauce, red onion, cheddar, ranch drizzle',
        price: 15.99,
        category: 'Specialty Pizzas',
      },
      {
        name: 'Veggie Garden',
        description: 'Bell peppers, mushrooms, olives, spinach, red onion, mozzarella',
        price: 13.99,
        category: 'Specialty Pizzas',
      },
      {
        name: 'Meat Lovers',
        description: 'Pepperoni, Italian sausage, bacon, ham, mozzarella, tomato sauce',
        price: 16.99,
        category: 'Specialty Pizzas',
      },
      {
        name: 'Buffalo Inferno',
        description: 'Buffalo chicken, jalapeños, blue cheese crumbles, mozzarella',
        price: 15.99,
        category: 'Specialty Pizzas',
      },
      {
        name: 'Garlic Bread',
        description: 'Toasted sourdough, garlic butter, parmesan, fresh parsley',
        price: 4.99,
        category: 'Sides',
      },
      {
        name: 'Caesar Salad',
        description: 'Romaine lettuce, caesar dressing, croutons, shaved parmesan',
        price: 7.99,
        category: 'Sides',
      },
      {
        name: 'Tiramisu',
        description: 'Classic Italian dessert with espresso-soaked ladyfingers and mascarpone',
        price: 6.99,
        category: 'Desserts',
      },
      {
        name: 'Soda (2L)',
        description: 'Choice of Coke, Sprite, or Fanta',
        price: 3.99,
        category: 'Drinks',
      },
    ],
  });
  console.log(`Created ${menuItems.count} menu items`);

  // ── Customers ────────────────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash('password123', 10);

  const john = await prisma.customer.create({
    data: {
      email: 'john@example.com',
      name: 'John Smith',
      passwordHash,
    },
  });

  const jane = await prisma.customer.create({
    data: {
      email: 'jane@example.com',
      name: 'Jane Doe',
      passwordHash,
    },
  });

  console.log(`Created customers: ${john.email}, ${jane.email}`);

  // ── Orders ───────────────────────────────────────────────────────────────
  // John's orders
  const order1 = await prisma.order.create({
    data: {
      customerId: john.id,
      status: OrderStatus.DELIVERED,
      items: [
        { name: 'Pepperoni Supreme', quantity: 1, price: 14.99 },
        { name: 'Garlic Bread', quantity: 1, price: 4.99 },
      ],
      total: 19.98,
      notes: 'Extra sauce please',
    },
  });

  const order2 = await prisma.order.create({
    data: {
      customerId: john.id,
      status: OrderStatus.DELIVERED,
      items: [
        // Wrong pizza — Margherita was ordered, Meat Lovers was delivered
        { name: 'Margherita Classic', quantity: 1, price: 12.99 },
        { name: 'Soda (2L)', quantity: 1, price: 3.99 },
      ],
      total: 16.98,
      notes: 'Please ring the doorbell',
    },
  });

  const order3 = await prisma.order.create({
    data: {
      customerId: john.id,
      status: OrderStatus.OUT_FOR_DELIVERY,
      items: [
        { name: 'BBQ Chicken Ranch', quantity: 2, price: 15.99 },
      ],
      total: 31.98,
    },
  });

  // Jane's orders
  const order4 = await prisma.order.create({
    data: {
      customerId: jane.id,
      status: OrderStatus.PREPARING,
      items: [
        { name: 'Veggie Garden', quantity: 1, price: 13.99 },
        { name: 'Caesar Salad', quantity: 1, price: 7.99 },
        { name: 'Tiramisu', quantity: 2, price: 6.99 },
      ],
      total: 35.96,
    },
  });

  console.log(`Created orders: ${order1.id}, ${order2.id}, ${order3.id}, ${order4.id}`);
  console.log('\n── Seed complete ──────────────────────────────────────────');
  console.log('Test credentials (both use password: password123):');
  console.log(`  john@example.com — 3 orders (latest: OUT_FOR_DELIVERY)`);
  console.log(`  jane@example.com — 1 order  (PREPARING)`);
  console.log('\nJohn order2 ID (wrong pizza scenario):', order2.id);
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
