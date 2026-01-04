# Testing Guide for SOSAB Invoice Management API

## Prerequisites
- Node.js installed
- MongoDB installed and running locally on port 27017
- Postman installed

## Getting Started

1.  **Start the Server** in development mode:
    ```bash
    npm run dev
    ```
    You should see `Server running in development mode on port 5000` and `MongoDB Connected`.

2.  **Import Postman Collection**:
    - Open Postman.
    - Click "Import" > "File" > "Upload Files".
    - Select `postman_collection.json` from the project root.

3.  **Environment Setup**:
    - The collection comes with a `URL` variable set to `http://localhost:5000`.
    - It creates a global `TOKEN` variable automatically after successful Login.

## Test Flow

1.  **Register a User**:
    - Open `Auth` > `Register`.
    - Send request. This creates an Admin user.
    - *Note*: If you want to test 'Accountant' role, change `"role": "admin"` to `"role": "accountant"` in the Body.

2.  **Login**:
    - Open `Auth` > `Login`.
    - Send request.
    - The `token` is automatically saved to your Postman environment for subsequent requests.

3.  **Create Supplier**:
    - Open `Suppliers` > `Create Supplier`.
    - Send request. Copy the `_id` of the created supplier from the response.

4.  **Upload Invoice Image**:
    - Open `Invoices` > `Upload Image`.
    - In the Body tab, select `form-data`.
    - Key: `file`, Value: Select a generic image or PDF from your computer.
    - Send request. Copy the filename returned (e.g. `invoice-xxx-123.jpg`).

5.  **Create Invoice**:
    - Open `Invoices` > `Create Invoice`.
    - Update the Body:
        - Paste the Supplier ID into `"supplier"`.
        - Paste the image filename into `"imageUrl"`.
    - Send request.

6.  **Verify Dashboard**:
    - Open `Stats` > `Dashboard Stats`.
    - Send request. You should see updated counts and totals.

7.  **Export**:
    - Open `Stats` > `Export PDF`.
    - Send request. In Postman, click "Save Response" > "Save to a file" to view the generated PDF.

## Troubleshooting

- **Server Error?** Check `logs/error.log` or the console output.
- **Not Authorized?** Ensure you ran the Login request first to set the `TOKEN`.
- **Image Upload Fail?** Ensure the `uploads` folder exists in the project root (it should have been created).
