const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({limit: '10mb'}));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

fs.mkdirSync(path.join(__dirname, 'uploads'), { recursive: true });

const dbPath = path.join(__dirname, 'products.db');
const db = new Database(dbPath);

db.prepare(`CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL,
  description TEXT,
  images TEXT,
  colors TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`).run();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, 'uploads')),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random()*1e9);
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, unique + ext);
  }
});
const upload = multer({ storage });

function toArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  if (typeof value === 'string') {
    return value.split(',').map(s => s.trim()).filter(Boolean);
  }
  return [];
}

function rowOut(row) {
  if (!row) return row;
  try { row.images = row.images ? JSON.parse(row.images) : []; } catch { row.images = []; }
  try { row.colors = row.colors ? JSON.parse(row.colors) : []; } catch { row.colors = []; }
  return row;
}

app.get('/api/health', (req,res)=>res.json({ok:true}));

app.get('/api/products', (req, res) => {
  const rows = db.prepare('SELECT * FROM products ORDER BY id DESC').all();
  res.json(rows.map(rowOut));
});

app.get('/api/products/:id', (req, res) => {
  const id = req.params.id;
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(rowOut(row));
});

app.post('/api/products', upload.array('images', 10), (req, res) => {
  try {
    const body = req.body || {};
    const name = body.name || body.title;
    const category = body.category || '';
    const price = parseFloat(body.price);
    const description = body.description || '';
    if (!name || Number.isNaN(price)) return res.status(400).json({ error: 'name and price are required' });

    const uploaded = (req.files || []).map(f => `/uploads/${f.filename}`);
    const existingImages = toArray(body.existingImages);
    const images = JSON.stringify([ ...existingImages, ...uploaded ]);

    const colors = JSON.stringify(toArray(body.colors));

    const info = db.prepare('INSERT INTO products (name, category, price, description, images, colors) VALUES (?,?,?,?,?,?)')
      .run(name, category, price, description, images, colors);

    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(rowOut(row));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.put('/api/products/:id', upload.array('images', 10), (req, res) => {
  try {
    const id = req.params.id;
    const existing = db.prepare('SELECT * FROM products WHERE id=?').get(id);
    if (!existing) return res.status(404).json({ error: 'Not found' });

    const body = req.body || {};
    const name = body.name || existing.name;
    const category = body.category || existing.category;
    const price = body.price !== undefined ? parseFloat(body.price) : existing.price;
    const description = body.description ?? existing.description;

    const existingImages = toArray(body.existingImages).length ? toArray(body.existingImages) 
                          : (existing.images ? JSON.parse(existing.images) : []);
    const uploaded = (req.files || []).map(f => `/uploads/${f.filename}`);
    const images = JSON.stringify([ ...existingImages, ...uploaded ]);

    const colorsArr = toArray(body.colors);
    const colors = JSON.stringify(colorsArr.length ? colorsArr : (existing.colors ? JSON.parse(existing.colors) : []));

    db.prepare('UPDATE products SET name=?, category=?, price=?, description=?, images=?, colors=? WHERE id=?')
      .run(name, category, price, description, images, colors, id);

    const row = db.prepare('SELECT * FROM products WHERE id=?').get(id);
    res.json(rowOut(row));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.delete('/api/products/:id', (req, res) => {
  const id = req.params.id;
  const info = db.prepare('DELETE FROM products WHERE id=?').run(id);
  res.json({ deleted: info.changes > 0 });
});

app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
