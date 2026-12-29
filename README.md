# Margin Notes: Blog Platform with Comments

Stack: HTML/CSS/JavaScript, Node.js + Express, MongoDB (Mongoose), JWT, bcrypt.

## Run
1. Install Node.js 18+ and MongoDB (or use a MongoDB Atlas connection string).
2. `npm install`
3. Copy `.env.example` to `.env` and set JWT_SECRET.
4. `npm start`, then open http://localhost:3000

## REST API
| Method | Route | Access |
|---|---|---|
| POST | /api/register, /api/login | Public |
| GET | /api/posts, /api/posts/:id | Public |
| POST | /api/posts | Logged in |
| PUT, DELETE | /api/posts/:id | Post author |
| POST | /api/posts/:id/comments | Logged in |
| DELETE | /api/posts/:id/comments/:cid | Comment or post author |

## Test
Register, publish a post, edit it. Register a second account, comment, and confirm that account cannot edit or delete the post. Delete the comment, then the post.
