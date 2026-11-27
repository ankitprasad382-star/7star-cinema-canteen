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
const ADMIN = String(process.env.ADMIN_PASSWORD || 'change-me').trim();
const DB = path.join(root, 'Order.json');

const UPI_ID = '8669335005@okbizaxis';
const PAYEE_NAME = 'Maharaja Promoters Builders and Developers';

const prices = {
  'Popcorn Cone': 100,
  'Medium Tub': 250,
  'Big Tub': 400,
  Nachos: 200,
  Samosa: 80,
  Fries: 150,
  'Veg Sandwich': 100,
  Burger: 100,
  'Veg Puff': 80,
  Pepsi: 100,
  Mirinda: 100,
  '7Up': 100,
  'Tea / Coffee': 60,
  'Mineral Water': 20,
  'Cold Coffee': 100,
  Pastry: 80,
  Mousse: 100
};

const read = () => {
  try {
    return JSON.parse(fs.readFileSync(DB, 'utf8'));
  } catch {
    return [];
  }
};

const save = x => fs.writeFileSync(DB, JSON.stringify(x, null, 2));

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

      for (const x of b.items) {
        const price = prices[x.name];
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
        pa: UPI_ID,
        pn: PAYEE_NAME,
        am: total.toFixed(2),
        cu: 'INR',
        tn: '7STAR Order ' + orderNumber
      });

      return send(res, 200, {
        orderNumber,
        total,
        paymentUri: 'upi://pay?' + params.toString()
      });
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
      const file = u.pathname === '/'
        ? 'index.html'
        : u.pathname === '/admin'
          ? 'admin.html'
          : u.pathname.slice(1);

      const filePath = path.join(root, file);

      if (!filePath.startsWith(root) || !fs.existsSync(filePath)) {
        return send(res, 404, { error: 'Not found' });
      }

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
