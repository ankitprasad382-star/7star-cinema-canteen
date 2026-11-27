const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = __dirname;

if (fs.existsSync(path.join(root, '.env'))) {
  for (const l of fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

const PORT = +(process.env.PORT || 3000);
const ADMIN = String(process.env.ADMIN_PASSWORD || '').trim();
if (ADMIN.length < 12 || ADMIN === 'CHANGE_THIS_TO_A_LONG_RANDOM_PASSWORD') {
  console.error('Set a strong ADMIN_PASSWORD (at least 12 characters) in .env before starting.');
  process.exit(1);
}
const DB = path.join(root, 'Order.json');
const PRODUCTS_DB = path.join(root, 'products.json');
const SETTINGS_DB = path.join(root, 'settings.json');
const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } };
const readProducts = () => readJson(PRODUCTS_DB, []);
const readSettings = () => readJson(SETTINGS_DB, { upiId: '', payeeName: '' });

const read = () => {
  try {
    return JSON.parse(fs.readFileSync(DB, 'utf8'));
  } catch {
    return [];
  }
};

const save = x => fs.writeFileSync(DB, JSON.stringify(x, null, 2));
const saveJson = (file, x) => fs.writeFileSync(file, JSON.stringify(x, null, 2));

const send = (res, status, data) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
};

const body = req => new Promise((resolve, reject) => {
  let data = '';
  req.on('data', chunk => {
    data += chunk;
    if (data.length > 100000) reject(Error('Request too large'));
  });
  req.on('end', () => {
    try {
      resolve(JSON.parse(data || '{}'));
    } catch {
      reject(Error('Invalid JSON'));
    }
  });
});

const isAdmin = req => String(req.headers['x-admin-password'] || '').trim() === ADMIN;

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');

  try {
    if (req.method === 'POST' && u.pathname === '/api/create-order') {
      const b = await body(req);

      if (
        !b.customer?.name ||
        !/^[6-9]\d{9}$/.test(String(b.customer.phone || '')) ||
        !b.customer?.seatNumber ||
        !Array.isArray(b.items) ||
        !b.items.length
      ) {
        return send(res, 400, {
          error: 'नाव, मोबाइल नंबर, Seat Number आणि Cart आवश्यक आहे.'
        });
      }

      let total = 0;
      const items = [];
      const activeProducts = readProducts().filter(p => p.enabled);

      for (const x of b.items) {
        const product = activeProducts.find(p => p.name === x.name);
        const price = product ? Number(product.price) : 0;
        const qty = Number(x.qty);

        if (!price || !Number.isInteger(qty) || qty < 1 || qty > 30) {
          return send(res, 400, { error: 'Invalid item or quantity' });
        }

        items.push({
          name: x.name,
          qty,
          price,
          subtotal: price * qty
        });

        total += price * qty;
      }

      const settings = readSettings();
      const upiId = String(settings.upiId || '').trim();
      const payeeName = String(settings.payeeName || '').trim();

      if (
        !/^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$/.test(upiId) ||
        !payeeName
      ) {
        return send(res, 500, {
          error: 'UPI Settings उपलब्ध नाहीत. Admin मध्ये UPI ID तपासा.'
        });
      }

      const orderNumber = '7STAR' + crypto.randomInt(10000, 99999);

      const order = {
        orderNumber,
        customer: {
          name: String(b.customer.name).slice(0, 80),
          phone: String(b.customer.phone),
          seatNumber: String(b.customer.seatNumber).slice(0, 30)
        },
        items,
        total,
        paymentStatus: 'Pending',
        status: 'Payment Pending',
        createdAt: new Date().toISOString()
      };

      const orders = read();
      orders.push(order);
      save(orders);

      const params = new URLSearchParams({
        pa: upiId,
        pn: payeeName,
        tr: orderNumber,
        am: total.toFixed(2),
        cu: 'INR',
        tn: '7STAR Order ' + orderNumber
      });

      return send(res, 200, {
        orderNumber,
        total,
        paymentUri: 'upi://pay?' + params.toString()
      });
        orderNumber,
        total,
        paymentUri: 'upi://pay?' + params.toString()
      });
    }

    if (req.method === 'GET' && u.pathname === '/api/config') {
      const settings = readSettings();
      return send(res, 200, { products: readProducts().filter(p => p.enabled), payeeName: settings.payeeName, upiId: settings.upiId });
    }

    if (req.method === 'GET' && u.pathname === '/api/admin/products') {
      if (!isAdmin(req)) return send(res, 401, { error: 'Admin password चुकीचा आहे' });
      return send(res, 200, { products: readProducts(), settings: readSettings() });
    }

    if (req.method === 'POST' && u.pathname === '/api/admin/products/save') {
      if (!isAdmin(req)) return send(res, 401, { error: 'Unauthorized' });
      const b = await body(req);
      const name = String(b.name || '').trim();
      const category = String(b.category || '').trim();
      const price = Number(b.price);
      const image = String(b.image || '').trim();
      if (!name || !category || !Number.isFinite(price) || price <= 0 || price > 100000) return send(res, 400, { error: 'नाव, Category आणि योग्य किंमत आवश्यक आहे.' });
      if (image && !/^https:\/\//i.test(image)) return send(res, 400, { error: 'फोटोसाठी https URL वापरा.' });
      const products = readProducts();
      const id = String(b.id || '').trim();
      if (id) {
        const item = products.find(p => p.id === id);
        if (!item) return send(res, 404, { error: 'Product सापडला नाही' });
        Object.assign(item, { name, category, price, image });
      } else {
        const newId = crypto.randomBytes(8).toString('hex');
        products.push({ id: newId, name, category, price, image, enabled: true });
      }
      saveJson(PRODUCTS_DB, products);
      return send(res, 200, { ok: true, products });
    }

    if (req.method === 'POST' && u.pathname === '/api/admin/products/toggle') {
      if (!isAdmin(req)) return send(res, 401, { error: 'Unauthorized' });
      const b = await body(req); const products = readProducts(); const item = products.find(p => p.id === b.id);
      if (!item) return send(res, 404, { error: 'Product सापडला नाही' });
      item.enabled = !!b.enabled; saveJson(PRODUCTS_DB, products); return send(res, 200, { ok: true });
    }

    if (req.method === 'POST' && u.pathname === '/api/admin/products/delete') {
      if (!isAdmin(req)) return send(res, 401, { error: 'Unauthorized' });
      const b = await body(req); const products = readProducts().filter(p => p.id !== b.id);
      saveJson(PRODUCTS_DB, products); return send(res, 200, { ok: true });
    }

    if (req.method === 'POST' && u.pathname === '/api/admin/settings') {
      if (!isAdmin(req)) return send(res, 401, { error: 'Unauthorized' });
      const b = await body(req); const upiId = String(b.upiId || '').trim(); const payeeName = String(b.payeeName || '').trim();
      if (!/^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$/.test(upiId) || !payeeName) return send(res, 400, { error: 'योग्य UPI ID आणि Payee Name भरा.' });
      saveJson(SETTINGS_DB, { upiId, payeeName }); return send(res, 200, { ok: true });
    }

    if (req.method === 'GET' && u.pathname === '/api/admin/orders') {
      if (!isAdmin(req)) {
        return send(res, 401, { error: 'Admin password चुकीचा आहे' });
      }

      return send(res, 200, { orders: read().reverse() });
    }

    if (req.method === 'POST' && u.pathname === '/api/admin/confirm-payment') {
      if (!isAdmin(req)) {
        return send(res, 401, { error: 'Unauthorized' });
      }

      const b = await body(req);
      const orders = read();
      const order = orders.find(x => x.orderNumber === b.orderNumber);

      if (!order) {
        return send(res, 404, { error: 'Order not found' });
      }

      if (order.paymentStatus === 'Paid') {
        return send(res, 400, { error: 'Payment already confirmed' });
      }

      order.paymentStatus = 'Paid';
      order.status = 'Pending';
      order.paidAt = new Date().toISOString();

      save(orders);
      return send(res, 200, { ok: true });
    }

    if (req.method === 'POST' && u.pathname === '/api/admin/status') {
      if (!isAdmin(req)) {
        return send(res, 401, { error: 'Unauthorized' });
      }

      const b = await body(req);
      const orders = read();
      const order = orders.find(x => x.orderNumber === b.orderNumber);

      if (!order) {
        return send(res, 404, { error: 'Order not found' });
      }

      if (order.paymentStatus !== 'Paid') {
        return send(res, 400, { error: 'Payment not confirmed' });
      }

      if (!['Pending', 'Preparing', 'Ready', 'Collected'].includes(b.status)) {
        return send(res, 400, { error: 'Invalid status' });
      }

      order.status = b.status;
      save(orders);

      return send(res, 200, { ok: true });
    }

    if (req.method === 'GET') {
      const file = u.pathname === '/' ? 'index.html' : u.pathname === '/admin' ? 'admin.html' : '';
      if (!file) return send(res, 404, { error: 'Not found' });
      const filePath = path.join(root, file);
      if (!fs.existsSync(filePath)) return send(res, 404, { error: 'Not found' });

      res.writeHead(200, {
        'Content-Type': filePath.endsWith('.html')
          ? 'text/html; charset=utf-8'
          : 'text/plain'
      });

      return fs.createReadStream(filePath).pipe(res);
    }

    return send(res, 404, { error: 'Not found' });

  } catch (e) {
    console.error(e);
    return send(res, 500, { error: e.message });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Open http://localhost:' + PORT);
});
