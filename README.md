# MarcoPolo

A decentralized ecommerce platform owned by its users. Buyers and sellers purchase MarcoPolo Coin (MPC) to participate in the marketplace, making every user a stakeholder. Blockchain-enforced ownership through Proof of Stake consensus ensures the platform is governed by the people who use it.

## How It Works

### Ownership Through MPC

Every user buys MarcoPolo Coin on the platform. All transactions (purchases, sales, staking) happen in MPC. Owning MPC makes you an owner of the platform:

- **Profit from growth** -- MPC follows a bonding curve (`price = $1 * (1 + circulatingSupply / maxSupply * 10)`). As more people join and buy coins, the price rises and early adopters benefit.
- **Stake to earn** -- Stake your MPC (minimum 10) to become a validator. Validators are selected proportionally to their stake and earn 50% of the 2% transaction fees on every block they validate.
- **Supply-demand pricing** -- Product prices are set in MPC by sellers. The real-dollar value of goods fluctuates with the coin price, creating a true supply-demand economy.

### Proof of Stake Consensus

Every purchase, coin trade, and stake action creates a blockchain transaction. Transactions are batched into blocks (up to 10 per block), and a validator is selected weighted by stake size. Validators earn fee rewards proportional to their stake. The chain is SHA-256 hashed and validated for integrity.

## Features

| Feature | Description |
|---|---|
| **User Accounts** | Register as buyer, seller, or both. JWT auth with bcrypt-hashed passwords. |
| **MPC Wallet** | Buy/sell MPC with USD. Stake/unstake for validator rewards. Full transaction history. |
| **Product Listings** | Create listings with title, description, price (MPC), shipping cost, category, and stock. |
| **Product Media** | Upload images and videos (up to 10 files, 10MB each). Gallery with thumbnail navigation. |
| **Search** | Full-text search across titles and descriptions. Filter by category, price range. Sort by relevance, price, rating, or date. |
| **Ratings** | 5-star rating system. One rating per user per product (updates on re-rate). Breakdown bars showing distribution. |
| **Comments** | Threaded comment section on every product. Post and delete your own comments. |
| **Orders** | Place orders with MPC. Seller receives payment minus 2% fee. Track status: confirmed, shipped, delivered. |
| **Shipping** | Seller sets shipping cost per product in MPC. Displayed to buyer at checkout. |
| **User Profiles** | Public profile with bio, wallet address, and product listings. |
| **Staker Leaderboard** | Top 10 stakers ranked by amount. |
| **Coin Dashboard** | Live MPC price, circulating supply, total staked, and block height on the homepage. |

## Tech Stack

- **Frontend**: React 18, TypeScript, React Router, Vite
- **Backend**: Express.js, TypeScript
- **Database**: sql.js (SQLite in-memory with file persistence)
- **Blockchain**: Custom implementation with SHA-256 hashing, Proof of Stake consensus
- **Auth**: JWT (7-day expiry), bcryptjs
- **File Uploads**: Multer (local disk storage)

## Project Structure

```
MarcoPolo/
  backend/
    src/
      blockchain/
        Block.ts          # Block class, Transaction interface, SHA-256 hashing
        Blockchain.ts     # Chain management, coin economics, bonding curve
        ProofOfStake.ts   # Validator selection, staking, reward calculation
      middleware/
        auth.ts           # JWT auth middleware, token generation
      routes/
        auth.ts           # Register, login, get current user
        users.ts          # User profiles, product listings by user
        products.ts       # CRUD products, media upload
        comments.ts       # Add/delete comments on products
        ratings.ts        # Rate products, get rating stats
        orders.ts         # Place orders, track status, manage sales
        wallet.ts         # Buy/sell MPC, stake/unstake, transaction history
        search.ts         # Full-text product search with filters
      database.ts         # sql.js wrapper, schema initialization
      server.ts           # Express app, route registration, startup
    uploads/              # Uploaded product media
  frontend/
    src/
      components/
        Navbar.tsx         # Navigation bar with search
        ProductCard.tsx    # Product grid card
        RatingStars.tsx    # Interactive star rating
        CommentSection.tsx # Comments list and form
        MediaUpload.tsx    # File upload button
      context/
        AuthContext.tsx    # Auth state provider
      pages/
        Home.tsx           # Homepage with coin banner and product grid
        Login.tsx          # Sign in form
        Register.tsx       # Registration form with role selection
        ProductDetail.tsx  # Product page with media, ratings, comments, buy
        CreateProduct.tsx  # New product listing form
        EditProduct.tsx    # Edit existing product
        UserProfile.tsx    # User profile page
        Wallet.tsx         # MPC wallet with buy/sell/stake/unstake
        Search.tsx         # Search results with filters
        Orders.tsx         # Purchase and sales history
      services/
        api.ts             # API client with auth headers
```

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### Run Development Servers

Start both in separate terminals:

```bash
# Terminal 1 -- Backend (port 4000)
cd backend
npm run dev

# Terminal 2 -- Frontend (port 3000)
cd frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The frontend proxies `/api` and `/uploads` requests to the backend.

### Build for Production

```bash
cd backend && npm run build
cd ../frontend && npm run build
```

Backend output goes to `backend/dist/`, frontend to `frontend/dist/`.

## Coin Economics

| Parameter | Value |
|---|---|
| Max Supply | 100,000,000 MPC |
| Starting Price | $1.00 |
| Pricing Model | Bonding curve |
| Transaction Fee | 2% |
| Minimum Stake | 10 MPC |
| Validator Reward | 50% of block fees, proportional to stake |
| Block Size | 10 transactions |

The bonding curve formula:

```
price = $1.00 * (1 + circulatingSupply / 100,000,000 * 10)
```

At 0 supply the price is $1.00. At 10M circulating it's $2.00. At 50M it's $6.00. Early buyers benefit as adoption grows.

## API Endpoints

### Auth
- `POST /api/auth/register` -- Create account (username, email, password, role)
- `POST /api/auth/login` -- Sign in (email, password)
- `GET /api/auth/me` -- Get current user profile

### Products
- `GET /api/products` -- List products (paginated, filterable by category)
- `GET /api/products/:id` -- Get product detail with media
- `POST /api/products` -- Create product (seller only)
- `PUT /api/products/:id` -- Update product (owner only)
- `DELETE /api/products/:id` -- Soft-delete product (owner only)
- `POST /api/products/:id/media` -- Upload images/videos (owner only)

### Search
- `GET /api/search?q=query` -- Search products (supports category, minPrice, maxPrice, sortBy)
- `GET /api/search/categories` -- List categories with counts

### Comments
- `GET /api/comments/product/:id` -- Get comments for a product
- `POST /api/comments/product/:id` -- Add comment (auth required)
- `DELETE /api/comments/:id` -- Delete comment (owner only)

### Ratings
- `GET /api/ratings/product/:id` -- Get rating stats and breakdown
- `POST /api/ratings/product/:id` -- Rate a product 1-5 (auth required)
- `GET /api/ratings/product/:id/user` -- Get current user's rating

### Orders
- `POST /api/orders` -- Place order (deducts MPC, credits seller)
- `GET /api/orders/my-orders` -- Get purchases
- `GET /api/orders/my-sales` -- Get sales (seller)
- `PUT /api/orders/:id/status` -- Update order status

### Wallet
- `GET /api/wallet/balance` -- Get balance, staked amount, coin price
- `POST /api/wallet/buy` -- Buy MPC with USD
- `POST /api/wallet/sell` -- Sell MPC for USD
- `POST /api/wallet/stake` -- Stake MPC
- `POST /api/wallet/unstake` -- Unstake MPC
- `GET /api/wallet/transactions` -- Transaction history
- `GET /api/wallet/stakers` -- Staker leaderboard
- `GET /api/wallet/coin-info` -- Coin price, supply, block height

### Users
- `GET /api/users/:id` -- Public profile
- `PUT /api/users/profile` -- Update bio/avatar (auth required)
- `GET /api/users/:id/products` -- User's product listings
