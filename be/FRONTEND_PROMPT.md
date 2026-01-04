# MASTER PROMPT — React Frontend (Invoice Management System for SOSAB)

## Role & Context
Act as a **Senior Frontend Engineer** and **UI/UX Designer**.
Your task is to build a modern, production-ready React frontend for the "Facture Track" system.
The backend is already built (Node.js/Express/MongoDB) and provides a REST API.
You need to create a professional, responsive, and secure web application that connects to this backend.

## 🛠️ Technology Stack
-   **Framework**: React (Vite)
-   **Styling**: Tailwind CSS (Use a professional design system, e.g., Shadcn UI or clean custom Tailwind components).
-   **State Management**: React Context API or Zustand (for Auth).
-   **Data Fetching**: React Query (TanStack Query) — *Critical for caching and loading states*.
-   **Forms**: React Hook Form + Zod validation.
-   **Routing**: React Router DOM v6+.
-   **Charts**: Recharts or Chart.js (for Admin Dashboard).
-   **HTTP Client**: Axios (configured with interceptors for JWT & Refresh Tokens).

## 🎨 Design Aesthetics (Critical)
-   **Style**: Modern Enterprise / Clean SaaS.
-   **Theme**: Professional color palette (Blues, Grays, White) with a clean Dark Mode option.
-   **Responsiveness**: Mobile-First approach. The app must work perfectly on smartphones (for Accountants uploading photos) and Desktops (for Admins viewing dashboards).
-   **Polish**: Use smooth transitions, loading skeletons, and toast notifications (e.g., React Hot Toast).

---

## 🔐 Authentication & Security Logic
-   **Login Page**: Clean form with Email/Password.
-   **Auth Flow**:
    -   On login, receive `accessToken` and `refreshToken`.
    -   Store `accessToken` in memory/state and `refreshToken` in HttpOnly cookie (or storage if backend requires).
    -   Implement **Axios Interceptors** to handle 401 errors and auto-refresh tokens invisibly.
-   **Protected Routes**: Create a `<ProtectedRoute allowedRoles={['...']} />` component to redirect unauthorized users.

---

## 👥 User Roles & Page Structure

### 1. Public Pages
-   **`/login`**: Professional login screen with company branding (SOSAB).

### 2. Accountant Pages (Role: `accountant`)
*Focus: Efficiency, Data Entry, Mobile Usability.*

-   **`/invoices/new` (Upload & Create)**:
    -   **File Upload Zone**: Drag & Drop area for PDF/Images.
    -   **Camera Integration**: On mobile, easy access to camera to snap invoice picture.
    -   **Form**: Supplier dropdown (searchable), Date picker, Amount input, Supplier Reference.
    -   **Preview**: Show a preview thumbnail of the uploaded image before submitting.
-   **`/invoices` (My Invoices)**:
    -   List of invoices submitted by the user.
    -   Status indicators.
    -   Quick filter by Date.

### 3. Admin Pages (Role: `admin`)
*Focus: Analysis, Oversight, Reporting.*

-   **`/dashboard` (Main Hub)**:
    -   **KPI Cards**: Total Expenses (Month/Year), Total Suppliers, Invoice Count.
    -   **Charts**:
        -   Bar Chart: Monthly Expenses Evolution.
        -   Pie Chart: Expenses by Supplier (Top 5).
    -   **Recent Activity**: List of latest uploads.
-   **`/suppliers`**:
    -   Manage Suppliers (CRUD).
    -   View total spend per supplier.
-   **`/invoices/all` (Master List)**:
    -   **Advanced Datatable**: Setup server-side pagination (API supports `page` & `limit`).
    -   **Filters**:
        -   Date Range Picker.
        -   Supplier Multi-select.
        -   Amount Range slider.
    -   **Columns**: Date, Supplier, Reference, Fiscal ID, Amount, Image Preview.
    -   **Actions**: "View Image" (opens modal with streamed image), "Download PDF" (uses backend export API).

---

## ⚙️ Core Technical Implementation Details

### API Integration Hooks (React Query)
Create custom hooks for ease of use:
-   `useLogin()`, `useUser()`
-   `useInvoices(filters)`
-   `useUploadInvoice()` — *Handle `FormData` for binary image upload correctly.*
-   `useDashboardStats()`

### Image Handling
-   The backend serves images at `/api/v1/invoices/image/:id`.
-   **Secure Image Component**: Since the image route is protected (requires Bearer token), standard `<img src="..." />` won't work easily.
-   **Solution**: Create a `<SecureImage imageId={...} />` component that fetches the image blob via Axios with the token, converts it to an ObjectURL, and displays it.

---

## 🎯 Deliverables
1.  **Project Setup**: Vite + Tailwind config.
2.  **API Service**: Centralized `api.js` with interceptors.
3.  **Components**: Reusable UI (Button, Input, Card, Modal, Datatable).
4.  **Pages**: Implemented as described above.
5.  **Logic**: Full connection to the running backend.
