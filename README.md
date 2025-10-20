# StockFlow API (Mock Implementation)

This repository contains a minimal Node.js implementation of the core
endpoints described in the StockFlow project.  It is designed for
development and testing purposes only and stores all data in memory.

Because this environment cannot install external packages from NPM, the
API uses only built‑in Node.js modules.  There are **no external
dependencies**.  To run the server you only need Node.js v18 or later.

## Getting Started

1.  Clone or download this folder to your local machine.
2.  Ensure you have Node.js installed.  You can verify by running

    ```bash
    node -v
    ```

3.  Navigate to the `stockflow_api` directory and start the server:

    ```bash
    node server.js
    ```

4.  The server will start on port **3000** by default.  You should
    see output similar to:

    ```text
    ✅ StockFlow API server running at http://localhost:3000
    ```

5.  You can now send HTTP requests to `http://localhost:3000` using
    tools like Postman or `curl`.  A convenience route
    `GET /api/v1` will respond with a simple health message.

## Authentication

Before calling any endpoint other than `/auth/register` or
`/auth/login`, you must obtain a **Bearer token** by registering or
logging in.  Include this token in the `Authorization` header of
subsequent requests.  For example:

```
Authorization: Bearer token-abc123xyz
```

If the token is missing or invalid, the server will respond with
HTTP 401.

## Endpoints

All endpoints accept and return JSON.  Required fields are noted.

### `POST /auth/register`

Register a new user.

Request body:

```json
{
  "email": "user@example.com",
  "password": "secret",
  "nombre": "Nombre Completo",
  "rol": "asociado"    // o "jefatura"
}
```

Response (201 Created):

```json
{
  "token": "token-abc123xyz",
  "user": {
    "id": "abcd1234",
    "email": "user@example.com",
    "nombre": "Nombre Completo",
    "rol": "asociado"
  }
}
```

### `POST /auth/login`

Authenticate an existing user.  Body parameters:

```json
{
  "email": "user@example.com",
  "password": "secret"
}
```

Returns a token and user data on success.  Returns HTTP 401 if
credentials are invalid.

### `GET /api/v1`

Quick health check.  Returns `{ "message": "API funcionando correctamente 🚀" }`.

### `GET /productos/:sku`

Retrieve details for a product by its SKU.  Requires authentication.

### `POST /productos`

Create a new product.  Requires authentication.  Body parameters:

```json
{
  "sku": "12345",
  "nombre": "Producto 1",
  "precio": 9.99,
  "ubicacion": "A1"
}
```

Returns the created product.  Returns HTTP 409 if a product with
the same SKU already exists.

### `PUT /productos/:sku`

Update an existing product.  Requires authentication.  Only fields
present in the request body will be updated.

### `POST /surtido`

Record a stock refill (surtido).  Requires authentication.

Body parameters:

```json
{
  "sku": "12345",
  "cantidad": 10,
  "ubicacion": "A1"
}
```

Returns the created record with a timestamp and the ID of the user
who created it.

### `GET /surtido/historial`

Retrieve a list of all recorded surtidos.  Supports optional query
parameters:

- `usuario`: user ID to filter by
- `desde`: ISO date/time string to filter records since a specific
  date
- `hasta`: ISO date/time string to filter up to a specific date

### `POST /tareas`

Create a task for an associate.  Requires authentication.  Body parameters:

```json
{
  "idAsociado": "abcd1234",
  "descripcion": "Verificar estantería A1",
  "fecha": "2025-10-20T08:00:00Z"
}
```

The new task will have a default `estado` of `pendiente`.

### `GET /tareas/:idAsociado`

Retrieve all tasks for a specific associate.  Requires authentication.

### `PATCH /tareas/:idTarea`

Update the status of a task.  Requires authentication.  Body:

```json
{
  "estado": "en proceso"  // o "completada", etc.
}
```

### `DELETE /tareas/:idTarea`

Delete a task by its ID.  Requires authentication.

## Notes

- This API stores everything in memory.  Restarting the server will
  reset all data (users, products, surtidos and tasks).
- Passwords are stored in plain text for simplicity.  **Do not**
  use this implementation in production.  Use a proper authentication
  library and database in a real application.
- The port can be customized by setting the `PORT` environment
  variable before starting the server.
