# Acadex

A web app for organising study resources by subject and sharing them with a community.

## Features
- **Personal Space:** subjects, resources (PDFs, links, documents, notes, videos), favorites and search
- **Community Space:** shared posts with likes, ratings, comments, reports, recommendations and notifications
- **Accounts:** email and Google sign-in, CAPTCHA, admin panel

## Tech stack
React (Vite) · FastAPI · PostgreSQL · JWT · Argon2 password hashing

## Setup
You need Python 3, Node.js and PostgreSQL.

### 1. Database
Create an empty database named `acadex`, then run `DB/schema.sql` on it (pgAdmin → Query Tool → F5).

### 2. Backend
Create `Backend/.env`:

    DB_HOST=localhost
    DB_PORT=5432
    DB_NAME=acadex
    DB_USER=postgres
    DB_PASSWORD=your_password
    JWT_SECRET_KEY=a_long_random_string
    JWT_EXPIRE_MINUTES=60
    PUBLIC_BASE_URL=http://localhost:8000
    GOOGLE_CLIENT_ID=your_google_client_id
    RECAPTCHA_SECRET_KEY=your_recaptcha_secret

Then run:

    cd Backend
    pip install -r requirements.txt
    uvicorn main:app --reload

### 3. Frontend
Create `Frontend/acadex/.env`:

    VITE_GOOGLE_CLIENT_ID=your_google_client_id
    VITE_RECAPTCHA_SITE_KEY=your_recaptcha_site_key

Then run:

    cd Frontend/acadex
    npm install
    npm run dev

Open http://localhost:5173.

### Admin account
Sign up, then run: `UPDATE users SET role = 'admin' WHERE username = 'your_username';`

## Tests
    cd Backend
    pip install pytest httpx
    pytest

## Architecture
```mermaid
flowchart LR
    B[Browser: React app] -->|HTTP + JWT| A[FastAPI backend]
    A --> D[(PostgreSQL)]
    A --> F[Uploaded files]
    B -.-> G[Google sign-in and reCAPTCHA]
    A -.->|verifies tokens| G
```

## ER diagram
```mermaid
erDiagram
    users ||--o{ subjects : owns
    subjects ||--o{ resources : contains
    users ||--o{ community_posts : shares
    community_posts ||--o{ comments : has
    users ||--o{ comments : writes
    community_posts ||--o{ post_likes : has
    users ||--o{ post_likes : gives
    community_posts ||--o{ post_ratings : has
    users ||--o{ post_ratings : gives
    community_posts ||--o{ reports : receives
    users ||--o{ reports : files
    users ||--o{ notifications : receives
    users |o--o{ notifications : sends
    community_posts |o--o{ notifications : about
```

## Known limitations
- Uploaded files can be opened by anyone who has the link.
- Uploads are limited to 250 MB, checked after the file has been received.
- The community feed loads all posts in one request.
