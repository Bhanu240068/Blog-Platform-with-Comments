require('dotenv').config();
const express = require('express'), mongoose = require('mongoose');
const bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const { PORT = 3000, MONGO_URI, JWT_SECRET } = process.env;
if (!MONGO_URI || !JWT_SECRET) throw new Error('Copy .env.example to .env first');
const { Schema, model } = mongoose;
const ref = { type: Schema.Types.ObjectId, ref: 'User' };

const User = model('User', new Schema({ name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true }, password: String }));
const Post = model('Post', new Schema({ author: ref,
  title: { type: String, required: true, trim: true }, body: { type: String, required: true, trim: true },
  comments: [{ author: ref, text: { type: String, required: true, trim: true }, at: { type: Date, default: Date.now } }]
}, { timestamps: true }));

const app = express();
app.use(express.json(), express.static('public'));
const fail = (res, code, error) => res.status(code).json({ error });
async function auth(req, res, next) {
  try {
    const { id } = jwt.verify((req.headers.authorization || '').slice(7), JWT_SECRET);
    req.user = await User.findById(id);
  } catch {}
  req.user ? next() : fail(res, 401, 'Please log in');
}
const session = u => ({ id: u.id, name: u.name, token: jwt.sign({ id: u.id }, JWT_SECRET, { expiresIn: '1d' }) });

app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || String(password || '').length < 6) return fail(res, 400, 'Enter name, email and a password of 6+ characters');
  if (await User.exists({ email: String(email).toLowerCase() })) return fail(res, 409, 'That email is already registered');
  res.status(201).json(session(await User.create({ name, email, password: await bcrypt.hash(String(password), 10) })));
});
app.post('/api/login', async (req, res) => {
  const u = await User.findOne({ email: String(req.body.email).toLowerCase() });
  if (!u || !await bcrypt.compare(String(req.body.password), u.password)) return fail(res, 401, 'Wrong email or password');
  res.json(session(u));
});

const full = q => q.populate('author', 'name').populate('comments.author', 'name');
app.get('/api/posts', async (req, res) => res.json(await full(Post.find().sort('-createdAt'))));
app.get('/api/posts/:id', async (req, res) => {
  const p = await full(Post.findById(req.params.id));
  p ? res.json(p) : fail(res, 404, 'Post not found');
});
app.post('/api/posts', auth, async (req, res) => {
  const { title, body } = req.body;
  res.status(201).json(await Post.create({ title, body, author: req.user._id }));
});

// loads the post and allows only its author through
async function own(req, res, next) {
  req.post = await Post.findById(req.params.id);
  if (!req.post) return fail(res, 404, 'Post not found');
  req.post.author.equals(req.user._id) ? next() : fail(res, 403, 'Only the author can do that');
}
app.put('/api/posts/:id', auth, own, async (req, res) => {
  const { title, body } = req.body;
  req.post.set({ title, body });
  res.json(await req.post.save());
});
app.delete('/api/posts/:id', auth, own, async (req, res) => {
  await req.post.deleteOne(); res.json({ ok: true });
});

app.post('/api/posts/:id/comments', auth, async (req, res) => {
  const p = await Post.findById(req.params.id);
  if (!p) return fail(res, 404, 'Post not found');
  p.comments.push({ author: req.user._id, text: req.body.text });
  await p.save(); res.status(201).json({ ok: true });
});
app.delete('/api/posts/:id/comments/:cid', auth, async (req, res) => {
  const p = await Post.findById(req.params.id), c = p?.comments.id(req.params.cid);
  if (!c) return fail(res, 404, 'Comment not found');
  if (!c.author.equals(req.user._id) && !p.author.equals(req.user._id)) return fail(res, 403, 'Not allowed');
  c.deleteOne(); await p.save(); res.json({ ok: true });
});
app.use((err, req, res, next) => fail(res, 400, err.message));
mongoose.connect(MONGO_URI).then(() => app.listen(PORT, () => console.log(`Open http://localhost:${PORT}`)));
