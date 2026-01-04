# Facture Track - SOSAB Invoice Management Backend

A production-ready MERN backend for managing supplier invoices, designed for SOSAB (Construction Company). This system handles invoice tracking, image storage, supplier management, and financial reporting.

## 🚀 Features

-   **Authentication & RBAC**:
    -   Secure JWT Authentication.
    -   Role-Based Access Control (Admin vs. Accountant).
    -   Refresh Token mechanism for persistent sessions.
-   **Invoice Management**:
    -   Create, List, and Filter invoices.
    -   **DB-Based Image Storage**: Invoice images/PDFs are stored directly in MongoDB as binary data for portability and security.
    -   Duplicate invoice prevention logic.
-   **Supplier Management**:
    -   Track suppliers with unique Fiscal IDs (`Matricule Fiscale`).
    -   Auto-calculate total expenses per supplier.
-   **Dashboard & Reporting**:
    -   Real-time financial statistics (Total expenses, monthly evolution).
    -   **Export Capabilities**: Generate professional PDF reports and Excel spreadsheets.
-   **Security**:
    -   Security headers (`helmet`), Rate Limiting, Data Sanitization.

## 🛠️ Tech Stack

-   **Runtime**: Node.js
-   **Framework**: Express.js
-   **Database**: MongoDB (Mongoose Schema)
-   **Binary Storage**: MongoDB (Buffer/GridFS conceptual approach using separate Collection)
-   **Stats/Export**: Aggregation Pipelines, `pdfkit`, `exceljs`

## 📂 Project Structure

```
├── config/         # DB and Env configuration
├── controllers/    # Request handlers
├── middlewares/    # Auth, Validation, Upload, Error handling
├── models/         # Mongoose Schemas (User, Supplier, Invoice, Image)
├── routes/         # API Route definitions
├── services/       # Business logic layer
├── utils/          # Helper classes (AppError)
├── validators/     # Joi validation schemas
└── logs/           # Application logs
```

## ⚡ Getting Started

### Prerequisites

-   Node.js (v18+ recommended)
-   MongoDB (Local running on port 27017 or Atlas URI)

### Installation

1.  **Clone the repository**
    ```bash
    git clone <repository-url>
    cd facture-track
    ```

2.  **Install Dependencies**
    ```bash
    npm install
    ```

3.  **Environment Setup**
    -   Create a `.env` file in the root directory.
    -   See [ENV_GUIDE.md](ENV_GUIDE.md) for detailed configuration instructions.

### Running the Server

-   **Development Mode** (with hot-reload):
    ```bash
    npm run dev
    ```
-   **Production Mode**:
    ```bash
    npm start
    ```

## 🧪 Testing & API Documentation

-   **Testing Guide**: See [TESTING.md](TESTING.md) for a step-by-step walkthrough.
-   **Postman**: Import the included `postman_collection.json` file into Postman to test all endpoints.

## 🔐 API Endpoints Overview

**Authentication**
-   `POST /api/v1/auth/register` - Register a new user
-   `POST /api/v1/auth/login` - Login
-   `GET /api/v1/auth/me` - Get current user profile

**Suppliers**
-   `POST /api/v1/suppliers` - Create Supplier
-   `GET /api/v1/suppliers` - Get All Suppliers

**Invoices**
-   `POST /api/v1/invoices/upload` - Upload Invoice Image (Returns ID)
-   `GET /api/v1/invoices/image/:id` - View Invoice Image
-   `POST /api/v1/invoices` - Create Invoice (requires Image ID)
-   `GET /api/v1/invoices` - List Invoices (supports filtering/pagination)

**Stats**
-   `GET /api/v1/stats/dashboard` - Get Dashboard Data
-   `GET /api/v1/stats/export?format=pdf` - Export Report
