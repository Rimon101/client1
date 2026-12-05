import { db } from '../server/src/db.js';

const show = (label, rows) => {
  console.log(`\n== ${label} (${rows.length}) ==`);
  for (const row of rows) console.log(JSON.stringify(row));
};

show('users', db.prepare('SELECT id, name, phone, email, status, created_at FROM users').all());
show('orders', db.prepare('SELECT id, customer_name, phone, total, status, created_at FROM orders').all());
show('categories', db.prepare('SELECT * FROM categories ORDER BY sort').all());
show('products', db.prepare('SELECT id, name, category, price, stock, active FROM products').all());
show('coupons', db.prepare('SELECT id, code, discount_type, value, active FROM coupons').all());
show('complaints', db.prepare('SELECT id, phone, status, created_at FROM complaints').all());
show('visitors', db.prepare('SELECT COUNT(*) AS count FROM visitors').all());
show('notifications', db.prepare('SELECT id, type, title, read, created_at FROM notifications').all());
show('banners', db.prepare('SELECT id, src, active, sort FROM banners').all());
