# ZESTO --- Role-Based Food Delivery Platform

ZESTO is a food delivery platform for **customers, restaurant owners
(sellers), and riders**. It is being developed with a React frontend and
a microservices-oriented backend. The current backend is split into
Auth, Restaurant, and Utils services.

> **Project status:** Work in progress. This README separates
> implemented features from ongoing work and planned infrastructure.

------------------------------------------------------------------------

## Contents

-   [Screenshots](#screenshots)
-   [Features and Development Status](#features-and-development-status)
-   [Architecture](#architecture)
-   [Technology Stack](#technology-stack)
-   [Repository Structure](#repository-structure)
-   [Key Engineering Decisions](#key-engineering-decisions)
-   [Getting Started](#getting-started)
-   [Environment Configuration](#environment-configuration)
-   [Running the Project](#running-the-project)
-   [API Overview](#api-overview)
-   [Roadmap](#roadmap)

------------------------------------------------------------------------

## Screenshots

Add your actual screenshots to `docs/screenshots/` and use these
filenames.

### Restaurant Discovery

![Restaurant discovery
page](docs/screenshots/01-restaurant-discovery.png)

### Restaurant Menu

![Restaurant menu page](docs/screenshots/02-restaurant-menu.png)

### Shopping Cart

![Shopping cart](docs/screenshots/03-cart.png)

### Delivery Addresses

![Address management](docs/screenshots/04-addresses.png)

### Seller Dashboard

![Seller dashboard](docs/screenshots/05-seller-dashboard.png)

### System Architecture

![ZESTO architecture](docs/screenshots/06-architecture.png)

------------------------------------------------------------------------

## Features and Development Status

### Implemented

**Authentication and authorization**
- Google OAuth 2.0 using the authorization-code flow.
- JWT access and refresh tokens.
- HTTP-only cookies for secure token delivery.
- Refresh-token rotation, with hashed refresh tokens stored in the Auth database.
- Customer, seller, and rider roles.
- Protected routes using JWT verification and role/ownership middleware.
- Axios-based automatic token refresh handling on the frontend.

**Restaurant and menu management**
- Create, edit, and retrieve restaurant information.
- Update restaurant open/closed status.
- Discover nearby restaurants using MongoDB geospatial queries.
- Add menu items with image upload.
- Delete menu items and toggle item availability.
- Seller ownership checks for protected restaurant and menu operations.

**Cart management**
- Add items, increment/decrement quantities, fetch cart contents, and clear the cart.
- One-restaurant-per-cart restriction.
- Cart data references menu items and restaurants.

**Address and geospatial support**
- Add, list, and delete customer addresses.
- Store locations as GeoJSON `Point` values.
- MongoDB `2dsphere` indexes for geospatial queries.
- `$geoNear` for nearby restaurant discovery and delivery-distance calculation.
- GeoJSON coordinate order: **[longitude, latitude]**.

**Order management and checkout**
- Create orders after validating the delivery address, cart, and restaurant.
- Calculate delivery distance using MongoDB geospatial queries.
- Server-side calculation of subtotal, delivery fee, platform fee, and total amount.
- Store order items and delivery-address snapshots.
- Maintain order payment status and order expiry timestamps.
- Customer order history and individual order details.
- Seller order dashboard to view and manage incoming orders.
- Update order status through `accepted`, `preparing`, and `ready_for_rider`.
- Clear purchased cart items after successful payment.

**Payment integration**
- Razorpay test-mode integration.
- Create Razorpay gateway orders through the Utils Service.
- Internal order lookup endpoint with service-key authentication and pending-payment validation.
- Server-side Razorpay payment signature verification.
- Verify Razorpay receipt against the internal ZESTO order ID.
- Update order payment status only after successful verification.
- Payment-success events published through RabbitMQ.
- Restaurant Service consumes payment events and updates the corresponding order.

**Rider management**
- Create rider profiles with image upload.
- Retrieve rider profile information.
- Toggle rider availability.
- Store rider location using GeoJSON.
- Verify rider status before allowing online availability.
- Rider order-related APIs for accepting orders, retrieving current orders, and updating order status.

**Real-time communication**
- Dedicated Socket.IO Realtime Service.
- Socket authentication using JWT access-token cookies.
- Personal user rooms and restaurant-specific rooms.
- Internal service-to-service event emission with service-key authentication.
- Real-time new-order and order-update notifications.
- Rider-assignment notification event support.

**Shared utilities and messaging**
- Cloudinary image-upload utility.
- Restaurant Service communicates with Utils Service for image uploads.
- RabbitMQ integration for asynchronous payment-success events.
- Order-ready event publisher for notifying the rider workflow.
- RabbitMQ consumer implementation for processing order-ready events.

### In Progress

- **Rider assignment:** Complete the end-to-end flow for finding nearby available riders, sending requests, and handling rider acceptance.
- **Rider delivery workflow:** Complete and test order pickup, delivery status transitions, and customer delivery tracking.
- **Rider event integration:** Connect the order-ready RabbitMQ consumer to the Rider Service startup and verify the complete event flow.
- **Retry mechanism:** Improve rider discovery and retry handling when no rider accepts an order.
- **End-to-end integration:** Test the complete customer → payment → restaurant → rider → delivery workflow.

### Planned

- Redis for caching and performance optimization.
- Docker and Docker Compose for containerized development and deployment.
- Dedicated Notification Service for centralized notifications.
- Further automated testing and production-level error handling.
- Logging, monitoring, and improved service reliability.

------------------------------------------------------------------------

## Architecture

### Current services


```text
                         React Frontend
                    Vite · TypeScript · Axios
                         localhost:5173
                               |
                   HTTP / HTTP-only Cookies
                      Socket.IO Connection
                               |
       +-----------------------+-----------------------+
       |                       |                       |
       v                       v                       v
  Auth Service          Restaurant Service         Utils Service
  localhost:5000        localhost:5001             localhost:5002
       |                       |                       |
       v                       v                       v
    Auth DB              Restaurant DB              Cloudinary
  User, RefreshToken    Restaurant, MenuItem,
                        Cart, Address, Order

                               |
                       Internal HTTP Calls
                               |
                               v
                         Rider Service
                       (Rider Management)
                               |
                               v
                           Rider DB
                       Rider Profiles

       +-----------------------+-----------------------+
                               |
                               v
                         Realtime Service
                           Socket.IO
                               |
                    Real-time Notifications
                    User / Restaurant Rooms

       +-----------------------------------------------+
                               |
                               v
                            RabbitMQ
                       (Message Broker)
                               |
                     Payment Success Events
                     Order Ready Events
```

`*` Rider assignment and delivery workflows are still under development. The order-ready consumer implementation exists but is not yet integrated into the Rider Service startup.

The Auth Service manages user identity, Google OAuth authentication, role management, and JWT access/refresh token issuance. Refresh-token rotation and hashed refresh-token storage are handled by the Auth Service.

The Restaurant Service manages restaurant information, menu items, cart operations, customer addresses, order creation, checkout, payment status, and restaurant order management. It also performs geospatial queries for nearby restaurant discovery and delivery-distance calculation.

The Utils Service handles Cloudinary image uploads and Razorpay payment operations, including gateway order creation and payment signature verification.

The Rider Service manages rider profiles, profile verification, availability, location updates, and rider-related order APIs.

The Realtime Service manages Socket.IO connections, user and restaurant rooms, and real-time order notifications. Internal services communicate with it through authenticated HTTP requests.

RabbitMQ is used for asynchronous communication between services. The payment-success event publisher and consumer are implemented, while the order-ready event publisher and rider-side consumer implementation are present but the complete rider event flow is still being integrated.

The Restaurant Service verifies access JWTs locally using the configured shared access-token secret. It does not need to call the Auth Service for every protected request.

### Current and planned infrastructure

**Implemented**
- RabbitMQ for asynchronous payment-success events.
- RabbitMQ order-ready event publishing and rider consumer implementation.
- Separate backend services for Auth, Restaurant, Utils, Rider, and Realtime.
- MongoDB databases for Auth, Restaurant, and Rider services.
- Cloudinary for image storage.
- Razorpay for payment processing.
- Socket.IO for real-time communication.

**Planned**
- Redis for caching and performance optimization.
- Docker and Docker Compose for containerized development and deployment.
- Dedicated Notification Service for centralized notification management.
- Complete rider assignment, pickup, and delivery tracking workflow.
```


------------------------------------------------------------------------

## Technology Stack

  -----------------------------------------------------------------------
  Category                Technologies            Status
  ----------------------- ----------------------- -----------------------
  Frontend                React, TypeScript,      Implemented
                          Vite, Axios             

  Backend                 Node.js, Express.js,    Implemented
                          TypeScript              

  Database / ODM          MongoDB, Mongoose       Implemented

  Authentication          Google OAuth 2.0, JWT,  Implemented
                          HTTP-only cookies       

  Geospatial queries      GeoJSON, MongoDB        Implemented
                          `2dsphere`, `$geoNear`  

  Image storage           Cloudinary              Implemented

  Payment gateway         Razorpay                Implemented

  Message broker          RabbitMQ                Implemented

  Caching                 Redis                   Planned

  Containerization        Docker, Docker Compose  Planned
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## Repository Structure

``` text

ZESTO/
├── README.md
│
├── docs/
│   └── screenshots/
│       ├── 01-restaurant-discovery.png
│       ├── 02-restaurant-menu.png
│       ├── 03-cart.png
│       ├── 04-addresses.png
│       ├── 05-seller-dashboard.png
│       └── 06-architecture.png
│
├── Frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── Context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── ui/
│   │   └── types.ts
│   └── package.json
│
└── services/
    │
    ├── auth/
    │   └── src/
    │       ├── config/
    │       ├── controllers/
    │       ├── middleware/
    │       ├── model/
    │       ├── routes/
    │       └── index.ts
    │
    ├── restaurant/
    │   └── src/
    │       ├── config/
    │       ├── controllers/
    │       ├── middleware/
    │       ├── models/
    │       ├── routes/
    │       └── index.ts
    │
    ├── utils/
    │   └── src/
    │       ├── config/
    │       ├── controllers/
    │       ├── routes/
    │       └── index.ts
    │
    ├── rider/
    │   └── src/
    │       ├── config/
    │       ├── controllers/
    │       ├── middleware/
    │       ├── model/
    │       ├── routes/
    │       └── index.ts
    │
    └── realtime/
        └── src/
            ├── routes/
            ├── index.ts
            └── socket.ts

```

------------------------------------------------------------------------

## Key Engineering Decisions

### 1. Service-owned data

Each backend service owns its data and exposes functionality through
APIs. Services refer to users and other resources by identifiers rather
than performing cross-database joins.

### 2. Local JWT verification

The Auth Service issues JWTs containing the user identifier and role.
Protected services verify access tokens locally using the configured
shared secret, avoiding an Auth Service network call on every request.

### 3. HTTP-only cookies

Tokens are stored in HTTP-only cookies so frontend JavaScript cannot
directly read them. Cookie, CORS, and CSRF settings must be configured
carefully, particularly when frontend and backend are deployed on
different domains.

### 4. Refresh-token rotation

Refresh tokens are rotated and their hashes are stored in the Auth
database. The frontend coordinates refresh requests to avoid multiple
simultaneous refresh attempts.

### 5. Geospatial search

Restaurant and address locations use GeoJSON `Point` values and
`2dsphere` indexes. MongoDB `$geoNear` supports proximity-based
restaurant discovery and distance calculation. Coordinates must be
supplied as `[longitude, latitude]`.

### 6. One restaurant per cart

A cart is restricted to items from one restaurant at a time. This keeps
restaurant ownership, order preparation, and delivery-fee calculation
unambiguous.

### 7. Order snapshots

The order workflow is designed to preserve item names/prices and
delivery-address details as they were at checkout. Later menu-price or
saved-address changes should not rewrite historical order details.

------------------------------------------------------------------------

## Getting Started

### Prerequisites

Make sure the following tools and accounts are available:

- **Node.js and npm** – Runtime and package management.
- **MongoDB** – Local MongoDB instance or MongoDB Atlas.
- **Google OAuth credentials** – For Google authentication.
- **Cloudinary account** – For image uploads.
- **Docker Desktop** – For running supporting services such as RabbitMQ, if required.

### 1. Clone the Repository

```bash
git clone https://github.com/Rakshit099-g/ZESTO.git
cd ZESTO
```

### 2. Install Dependencies

Install dependencies separately in each application and service directory.

```bash
# Frontend
cd Frontend
npm install

# Auth Service
cd ../services/auth
npm install

# Restaurant Service
cd ../restaurant
npm install

# Utils Service
cd ../utils
npm install

# Rider Service (if located inside services)
cd ../rider
npm install
```

### 3. Configure Environment Variables

Create the required environment files for each application and backend service.

Use the exact variable names referenced in the respective source code. Refer to the [Environment Configuration](#environment-configuration) section for the required configuration categories.

**Important:** Never commit environment files containing API keys, database credentials, JWT secrets, or OAuth client secrets.

### 4. Start the Services

Run the frontend and each backend service in separate terminals.

**Frontend**

```bash
cd Frontend
npm run dev
```

**Auth Service**

```bash
cd services/auth
npm run dev
```

**Restaurant Service**

```bash
cd services/restaurant
npm run dev
```

**Utils Service**

```bash
cd services/utils
npm run dev
```

**Rider Service**

```bash
cd services/rider
npm run dev
```

The frontend Vite development server typically runs at `http://localhost:5173`.

Backend services use the following documented ports. Verify the actual `PORT` configuration in each service's environment.

| Application / Service |         Default Port |
| --------------------- | -------------------: |
| Frontend              |                 5173 |
| Auth Service          |                 5000 |
| Restaurant Service    |                 5001 |
| Utils Service         |                 5002 |
| Realtime Service      |                 5004 |
| Rider Service         |                 5005 |

---

## Environment Configuration

Each service maintains its own configuration, keeping credentials and service-specific settings isolated.

| Service             | Configuration Required                                                                                                |
| ------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Frontend            | Backend API base URLs and Vite environment variables                                                                  |
| Auth Service        | Port, MongoDB URI, Google OAuth credentials, access-token secret, refresh-token secret, frontend origin               |
| Restaurant Service  | Port, MongoDB URI, JWT verification secret, frontend origin, Utils Service URL, internal service key (where required) |
| Utils Service       | Port, Cloudinary cloud name, API key, API secret                                                                      |
| Rider Service       | Port, MongoDB URI, JWT verification secret, service communication configuration                                       |
| Payment Integration | Razorpay key ID and secret (when configured), stored exclusively on the backend                                       |

Refer to each service's source code for the exact environment variable names and required values.

---

## Running the Project

Start all required services independently and ensure their dependencies, including MongoDB and RabbitMQ where applicable, are running.

| Application / Service |              Local Port | Start Command |
| --------------------- | ----------------------: | ------------- |
| Frontend              |                    5173 | `npm run dev` |
| Auth Service          |                    5000 | `npm run dev` |
| Restaurant Service    |                    5001 | `npm run dev` |
| Utils Service         |                    5002 | `npm run dev` |
| Realtime Service      |                    5004 | `npm run dev` |
| Rider Service         |                    5005 | `npm run dev` |


**Note:** Start supporting infrastructure before launching services that depend on it. Check individual `package.json` files for available scripts.

---

## API Overview

ZESTO follows a service-oriented backend architecture in which each service manages its own responsibilities and exposes functionality through dedicated API routes.

| Service / Module | Operations                                                                   | Responsibility                           |
| ---------------- | ---------------------------------------------------------------------------- | ---------------------------------------- |
| Auth             | Google OAuth, login, refresh, logout, current user, role management          | Authentication and authorization         |
| Restaurant       | Create, update, fetch own restaurant, nearby restaurants, restaurant details | Restaurant management and discovery      |
| Menu             | Create, list by restaurant, delete, update availability                      | Menu management                          |
| Cart             | Add items, fetch cart, increment, decrement, clear cart                      | Shopping cart management                 |
| Address          | Create, list, delete                                                         | Customer delivery-address management     |
| Order            | Create orders, retrieve order details, update order status                   | Order lifecycle management               |
| Rider            | Rider profile, availability, location, order assignment                      | Rider management and delivery operations |
| Utils            | Image upload                                                                 | Cloudinary integration                   |
| Payment          | Payment order creation and verification                                      | Payment processing and validation        |

For exact endpoint paths, HTTP methods, authentication requirements, and request schemas, refer to the corresponding service route and controller files.

---

## Key Technical Highlights

- **Service-oriented architecture:** Independent services with clearly separated responsibilities and service-owned data.
- **JWT authentication:** Local access-token verification across protected services.
- **HTTP-only cookies:** Secure token storage with refresh-token rotation.
- **Geospatial discovery:** MongoDB GeoJSON and `2dsphere` indexes for location-based restaurant discovery.
- **Real-time communication:** Socket-based updates for order tracking and status synchronization.
- **Event-driven communication:** RabbitMQ-based messaging for asynchronous service communication.
- **Image management:** Cloudinary integration through a dedicated Utils Service.
- **Role-based access control:** Separate functionality for customers, restaurant owners, and riders.

---

## Roadmap

- [x] Google OAuth and JWT authentication foundation
- [x] Refresh-token handling and authentication middleware
- [x] Restaurant and menu management
- [x] Cart operations and one-restaurant-per-cart restriction
- [x] Address management and GeoJSON geospatial support
- [x] Cloudinary image-upload utility
- [x] Rider profile and availability management
- [x] Order management and real-time status updates
- [x] RabbitMQ-based event-driven communication foundation
- [x] Complete end-to-end order lifecycle and checkout testing
- [x] Razorpay payment gateway integration and signature verification
- [x] Payment webhook verification and idempotent payment updates
- [ ] Complete and test rider assignment and delivery workflow
- [ ] Redis caching and performance optimization
- [ ] Docker and Docker Compose configuration
- [ ] Automated testing and deployment hardening

---

## Author

**Rakshit Gupta**

- GitHub: [Rakshit099-g](https://github.com/Rakshit099-g)
- Project Repository: [ZESTO](https://github.com/Rakshit099-g/ZESTO)

---

*ZESTO is an actively developed food-ordering platform built with a service-oriented architecture. Some features are still under development, and roadmap items should not be considered production-ready implementations.*

