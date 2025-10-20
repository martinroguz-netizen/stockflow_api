/*
 * StockFlow API
 *
 * This is a simple in‑memory implementation of the core StockFlow API
 * using only Node.js built‑in modules. It provides the following
 * endpoints for demonstration and testing purposes:
 *
 *   POST   /auth/register        Register a new user and return a token
 *   POST   /auth/login           Login an existing user and return a token
 *
 *   GET    /productos/:sku       Retrieve a product by SKU
 *   POST   /productos            Create a new product
 *   PUT    /productos/:sku       Update an existing product
 *
 *   POST   /surtido              Record a stock refill (surtido)
 *   GET    /surtido/historial    List all recorded surtidos
 *
 *   POST   /tareas               Create a task for an associate
 *   GET    /tareas/:idAsociado   List tasks for a specific associate
 *   PATCH  /tareas/:idTarea      Update the status of a task
 *   DELETE /tareas/:idTarea      Delete a task
 *
 * All endpoints except `/auth/register` and `/auth/login` require
 * authentication via a Bearer token in the `Authorization` header.
 * Tokens are generated on demand and stored in memory for the life
 * of the server process.
 */

const http = require('http');
const url = require('url');

// In‑memory data stores. In a real application these would be
// persisted in a database such as Firestore.
const users = [];
const products = [];
const surtidos = [];
const tasks = [];
// Map of token to user ID
const tokens = new Map();

/**
 * Generate a simple random ID. This is not cryptographically secure
 * and is intended solely for demonstration purposes. In a real
 * application consider using UUIDs from a library.
 *
 * @returns {string} A pseudo‑random ID
 */
function generateId() {
  return Math.random().toString(36).substring(2, 10);
}

/**
 * Generate a Bearer token for authentication. This associates
 * the generated token with the given user ID in the `tokens` map.
 *
 * @param {string} userId The ID of the user
 * @returns {string} The generated token
 */
function generateToken(userId) {
  const token = 'token-' + generateId() + generateId();
  tokens.set(token, userId);
  return token;
}

/**
 * Parse the request body as JSON. Returns a promise that resolves
 * with the parsed object or rejects with an error if the body is
 * invalid JSON.
 *
 * @param {http.IncomingMessage} req The HTTP request
 * @returns {Promise<any>} Promise resolving with parsed JSON
 */
function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
    });
    req.on('end', () => {
      if (!data) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(data);
        resolve(parsed);
      } catch (err) {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

/**
 * Send a JSON response with the given status code and payload.
 *
 * @param {http.ServerResponse} res The HTTP response
 * @param {number} statusCode HTTP status code
 * @param {any} payload The JSON payload to send
 */
function sendJson(res, statusCode, payload) {
  const response = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(response)
  });
  res.end(response);
}

/**
 * Middleware to ensure requests provide a valid Bearer token.
 * If authentication succeeds, the `req.userId` property is set.
 *
 * @param {http.IncomingMessage} req The HTTP request
 * @param {http.ServerResponse} res The HTTP response
 * @returns {boolean} True if authenticated, false otherwise
 */
function authenticate(req, res) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    sendJson(res, 401, { error: 'Authorization header missing or invalid' });
    return false;
  }
  const token = authHeader.substring(7).trim();
  const userId = tokens.get(token);
  if (!userId) {
    sendJson(res, 401, { error: 'Invalid or expired token' });
    return false;
  }
  req.userId = userId;
  return true;
}

/**
 * Find a user by email and password. This performs a plain text
 * comparison for demonstration purposes. In a real application
 * passwords should be hashed and salted using a library such
 * as bcrypt.
 *
 * @param {string} email The email address
 * @param {string} password The plain text password
 * @returns {object|undefined} The matching user or undefined
 */
function findUserByEmailAndPassword(email, password) {
  return users.find(u => u.email === email && u.password === password);
}

/**
 * Create the HTTP server and route requests to the appropriate
 * handlers. All JSON responses are standardized through
 * sendJson().
 */
const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname || '';
  const method = req.method || '';

  // Allow CORS for development convenience
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    // Route: POST /auth/register
    if (method === 'POST' && pathname === '/auth/register') {
      const body = await parseJsonBody(req);
      const { email, password, nombre, rol } = body;
      if (!email || !password || !nombre || !rol) {
        sendJson(res, 400, { error: 'email, password, nombre and rol are required' });
        return;
      }
      if (users.some(u => u.email === email)) {
        sendJson(res, 409, { error: 'User with this email already exists' });
        return;
      }
      const userId = generateId();
      const newUser = {
        id: userId,
        email,
        password,
        nombre,
        rol
      };
      users.push(newUser);
      const token = generateToken(userId);
      const { password: _pw, ...userResponse } = newUser;
      sendJson(res, 201, { token, user: userResponse });
      return;
    }

    // Route: POST /auth/login
    if (method === 'POST' && pathname === '/auth/login') {
      const body = await parseJsonBody(req);
      const { email, password } = body;
      if (!email || !password) {
        sendJson(res, 400, { error: 'email and password are required' });
        return;
      }
      const user = findUserByEmailAndPassword(email, password);
      if (!user) {
        sendJson(res, 401, { error: 'Invalid credentials' });
        return;
      }
      const token = generateToken(user.id);
      const { password: _pw, ...userResponse } = user;
      sendJson(res, 200, { token, user: userResponse });
      return;
    }

    // All other routes require authentication
    if (!authenticate(req, res)) {
      return;
    }

    // Route: GET /api/v1 or / (root) returns a hello message
    if (method === 'GET' && (pathname === '/api/v1' || pathname === '/')) {
      sendJson(res, 200, { message: 'API funcionando correctamente 🚀' });
      return;
    }

    // CRUD for productos
    // GET /productos/:sku
    if (method === 'GET' && pathname.startsWith('/productos/')) {
      const sku = pathname.split('/')[2];
      const product = products.find(p => p.sku === sku);
      if (!product) {
        sendJson(res, 404, { error: 'Product not found' });
        return;
      }
      sendJson(res, 200, product);
      return;
    }

    // POST /productos
    if (method === 'POST' && pathname === '/productos') {
      const body = await parseJsonBody(req);
      const { sku, nombre, precio, ubicacion } = body;
      if (!sku || !nombre || precio == null || !ubicacion) {
        sendJson(res, 400, { error: 'sku, nombre, precio and ubicacion are required' });
        return;
      }
      if (products.some(p => p.sku === sku)) {
        sendJson(res, 409, { error: 'Product with this SKU already exists' });
        return;
      }
      const newProduct = { sku, nombre, precio, ubicacion };
      products.push(newProduct);
      sendJson(res, 201, newProduct);
      return;
    }

    // PUT /productos/:sku
    if (method === 'PUT' && pathname.startsWith('/productos/')) {
      const sku = pathname.split('/')[2];
      const body = await parseJsonBody(req);
      const product = products.find(p => p.sku === sku);
      if (!product) {
        sendJson(res, 404, { error: 'Product not found' });
        return;
      }
      // Only update provided fields
      ['nombre', 'precio', 'ubicacion'].forEach(key => {
        if (body[key] !== undefined) {
          product[key] = body[key];
        }
      });
      sendJson(res, 200, product);
      return;
    }

    // Route: POST /surtido
    if (method === 'POST' && pathname === '/surtido') {
      const body = await parseJsonBody(req);
      const { sku, cantidad, ubicacion } = body;
      if (!sku || cantidad == null || !ubicacion) {
        sendJson(res, 400, { error: 'sku, cantidad and ubicacion are required' });
        return;
      }
      const product = products.find(p => p.sku === sku);
      if (!product) {
        sendJson(res, 404, { error: 'Product not found' });
        return;
      }
      const newRecord = {
        id: generateId(),
        sku,
        cantidad,
        ubicacion,
        usuario: req.userId,
        fecha: new Date().toISOString()
      };
      surtidos.push(newRecord);
      sendJson(res, 201, newRecord);
      return;
    }

    // Route: GET /surtido/historial
    if (method === 'GET' && pathname === '/surtido/historial') {
      // Optionally filter by usuario or date range
      const { usuario, desde, hasta } = parsedUrl.query;
      let result = surtidos.slice();
      if (usuario) {
        result = result.filter(r => r.usuario === usuario);
      }
      if (desde) {
        result = result.filter(r => r.fecha >= desde);
      }
      if (hasta) {
        result = result.filter(r => r.fecha <= hasta);
      }
      sendJson(res, 200, result);
      return;
    }

    // Route: POST /tareas
    if (method === 'POST' && pathname === '/tareas') {
      const body = await parseJsonBody(req);
      const { idAsociado, descripcion, fecha } = body;
      if (!idAsociado || !descripcion || !fecha) {
        sendJson(res, 400, { error: 'idAsociado, descripcion and fecha are required' });
        return;
      }
      const user = users.find(u => u.id === idAsociado);
      if (!user) {
        sendJson(res, 404, { error: 'Associated user not found' });
        return;
      }
      const newTask = {
        id: generateId(),
        idAsociado,
        descripcion,
        fecha,
        estado: 'pendiente'
      };
      tasks.push(newTask);
      sendJson(res, 201, newTask);
      return;
    }

    // Route: GET /tareas/:idAsociado
    if (method === 'GET' && pathname.startsWith('/tareas/')) {
      const idAsociado = pathname.split('/')[2];
      const user = users.find(u => u.id === idAsociado);
      if (!user) {
        sendJson(res, 404, { error: 'Associated user not found' });
        return;
      }
      const userTasks = tasks.filter(t => t.idAsociado === idAsociado);
      sendJson(res, 200, userTasks);
      return;
    }

    // Route: PATCH /tareas/:idTarea
    if (method === 'PATCH' && pathname.startsWith('/tareas/')) {
      const idTarea = pathname.split('/')[2];
      const body = await parseJsonBody(req);
      const { estado } = body;
      if (!estado) {
        sendJson(res, 400, { error: 'estado is required' });
        return;
      }
      const task = tasks.find(t => t.id === idTarea);
      if (!task) {
        sendJson(res, 404, { error: 'Task not found' });
        return;
      }
      task.estado = estado;
      sendJson(res, 200, task);
      return;
    }

    // Route: DELETE /tareas/:idTarea
    if (method === 'DELETE' && pathname.startsWith('/tareas/')) {
      const idTarea = pathname.split('/')[2];
      const index = tasks.findIndex(t => t.id === idTarea);
      if (index === -1) {
        sendJson(res, 404, { error: 'Task not found' });
        return;
      }
      const [deletedTask] = tasks.splice(index, 1);
      sendJson(res, 200, deletedTask);
      return;
    }

    // If no route matches, return 404
    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    // Unexpected server error
    console.error(err);
    sendJson(res, 500, { error: 'Internal server error' });
  }
});

// Determine port from environment or default to 3000
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`✅ StockFlow API server running at http://localhost:${PORT}`);
});
