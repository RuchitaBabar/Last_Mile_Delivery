# API Reference Documentation

All endpoints are hosted relative to the base URL configured via the server's running port (default `http://localhost:5000`).

---

## 1. Authentication & Onboarding Routes (Public)

### Register Customer
* **URL**: `/api/auth/signup/customer`
* **Method**: `POST`
* **Payload**:
  ```json
  {
    "email": "customer@test.com",
    "name": "John Customer",
    "phone": "9998887777",
    "password": "password123"
  }
  ```
* **Response (201 Created)**:
  ```json
  {
    "message": "Customer signup successful",
    "token": "JWT_TOKEN_STRING",
    "user": { "id": "UUID", "email": "customer@test.com", "name": "John Customer", "role": "CUSTOMER" }
  }
  ```

### Register Agent
* **URL**: `/api/auth/signup/agent`
* **Method**: `POST`
* **Payload**:
  ```json
  {
    "email": "agent@test.com",
    "name": "Agent Alpha",
    "phone": "9998886666",
    "password": "password123",
    "vehicleType": "BIKE",
    "kycDocUrl": "https://kyc.test.com/doc.pdf"
  }
  ```
* **Response (201 Created)**:
  ```json
  {
    "message": "Agent signup successful. Account is pending admin verification.",
    "userId": "UUID",
    "profileId": "UUID"
  }
  ```

### Redeem Admin Invitation
* **URL**: `/api/auth/signup/admin`
* **Method**: `POST`
* **Payload**:
  ```json
  {
    "token": "JWT_INVITE_TOKEN",
    "name": "Admin Name",
    "phone": "9998885555",
    "password": "password123"
  }
  ```
* **Response (201 Created)**:
  ```json
  {
    "message": "Admin account created successfully.",
    "user": { "id": "UUID", "email": "invited_email@test.com", "name": "Admin Name", "role": "ADMIN" }
  }
  ```

### User Login
* **URL**: `/api/auth/login`
* **Method**: `POST`
* **Payload**:
  ```json
  {
    "email": "user@test.com",
    "password": "password123"
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "message": "Login successful",
    "token": "JWT_TOKEN_STRING",
    "user": { "id": "UUID", "email": "user@test.com", "name": "User Name", "role": "CUSTOMER|AGENT|ADMIN" }
  }
  ```
* **Response (403 Forbidden)**: Returns a 403 blocking status if a pending/rejected agent attempts access:
  ```json
  { "error": "Your agent account is pending verification. Please contact an admin." }
  ```

---

## 2. Customer Routes (Token Required + CUSTOMER Role)

### Get Price Quote (No DB Record Created)
* **URL**: `/api/orders/quote`
* **Method**: `POST`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  ```json
  {
    "pickupPincode": "110001",
    "dropPincode": "110001",
    "length": 10.0,
    "breadth": 10.0,
    "height": 10.0,
    "actualWeight": 1.5,
    "orderType": "B2C",
    "paymentType": "PREPAID"
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "pickupZone": "North Zone",
    "dropZone": "North Zone",
    "zoneRelation": "intra",
    "volumetricWeight": 0.2,
    "billableWeight": 1.5,
    "rateApplied": 40.0,
    "codSurcharge": 0.0,
    "totalCharge": 60.0
  }
  ```

### Place Self-Serve Order (Rate Guaranteed)
* **URL**: `/api/orders/confirm`
* **Method**: `POST`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**: Same as quoting payload.
* **Response (201 Created)**:
  ```json
  {
    "message": "Order created successfully",
    "order": {
      "id": "UUID",
      "charge": 60.0,
      "chargeIsEstimated": false,
      "status": "ASSIGNED",
      "pendingAssignment": false,
      "assignedAgentId": "UUID"
    }
  }
  ```

### List Customer's Own Orders
* **URL**: `/api/orders`
* **Method**: `GET`
* **Headers**: `Authorization: Bearer <token>`
* **Response (200 OK)**: Returns list of order items including zones, assigned agent names, and status histories.

### Reschedule Failed Order
* **URL**: `/api/orders/:id/reschedule`
* **Method**: `POST`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  ```json
  { "deliveryDate": "2026-07-15T00:00:00.000Z" }
  ```
* **Response (200 OK)**:
  ```json
  {
    "message": "Order rescheduled successfully",
    "order": { "id": "UUID", "status": "ASSIGNED", "rescheduleCount": 1 }
  }
  ```

---

## 3. Delivery Agent Routes (Token Required + AGENT Role)

### List Assigned Active Deliveries
* **URL**: `/api/orders`
* **Method**: `GET`
* **Headers**: `Authorization: Bearer <token>`
* **Response (200 OK)**: Returns active deliveries assigned to the logged-in agent.

### Update Shipment Lifecycle Status
* **URL**: `/api/orders/:id/status`
* **Method**: `PATCH`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  - Standard status transition:
    ```json
    { "status": "IN_TRANSIT" }
    ```
  - Reconciling estimated order (Required for `Assigned` ➜ `Picked Up` transition on admin bookings):
    ```json
    {
      "status": "PICKED_UP",
      "actualWeight": 2.5,
      "length": 12,
      "breadth": 12,
      "height": 12
    }
    ```
* **Response (200 OK)**:
  ```json
  {
    "message": "Status updated successfully to PICKED_UP",
    "order": { "id": "UUID", "status": "PICKED_UP", "charge": 100.0, "chargeIsEstimated": false }
  }
  ```

---

## 4. Administrative Routes (Token Required + ADMIN Role)

### Place Admin-Assisted Order (Estimated Price)
* **URL**: `/api/orders/admin/confirm`
* **Method**: `POST`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  ```json
  {
    "customerId": "TARGET_CUSTOMER_UUID",
    "pickupPincode": "110001",
    "dropPincode": "110001",
    "length": 10.0,
    "breadth": 10.0,
    "height": 10.0,
    "actualWeight": 1.5,
    "orderType": "B2C",
    "paymentType": "PREPAID"
  }
  ```
* **Response (201 Created)**: Returns the order object with `chargeIsEstimated: true`.

### Manual Force Status Override (Bypasses transitions checks)
* **URL**: `/api/orders/:id/status/override`
* **Method**: `PATCH`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  ```json
  { "status": "DELIVERED", "notes": "Forced delivery by admin" }
  ```
* **Response (200 OK)**: Returns the updated order.

### Manual Agent Assignment Override
* **URL**: `/api/orders/:id/assign-agent`
* **Method**: `PATCH`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  ```json
  { "agentId": "AGENT_USER_UUID" }
  ```
* **Response (200 OK)**: Returns the updated order.

### List All Agent Profiles
* **URL**: `/api/admin/agents`
* **Method**: `GET`
* **Headers**: `Authorization: Bearer <token>`
* **Response (200 OK)**: Returns complete list of agent profiles.

### Verify / Approve / Reject Pending Agent
* **URL**: `/api/admin/agents/:profileId/verify`
* **Method**: `POST`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  ```json
  { "action": "APPROVED|REJECTED", "notes": "Admin review notes" }
  ```
* **Response (200 OK)**:
  ```json
  { "message": "Agent profile has been approved successfully." }
  ```

### Propose Admin Creation Request
* **URL**: `/api/auth/admin/propose`
* **Method**: `POST`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  ```json
  { "proposedEmail": "new-admin@test.com" }
  ```
* **Response (201 Created)**: Returns the pending proposal object.

### Approve Admin Proposal (Maker-Checker check)
* **URL**: `/api/auth/admin/approve`
* **Method**: `POST`
* **Headers**: `Authorization: Bearer <token>`
* **Payload**:
  ```json
  { "requestId": "PROPOSAL_UUID" }
  ```
* **Response (200 OK)**:
  ```json
  {
    "message": "Admin proposal approved successfully.",
    "inviteToken": "JWT_INVITE_SIGNUP_TOKEN"
  }
  ```

### List Admin Requests Queue
* **URL**: `/api/auth/admin/requests`
* **Method**: `GET`
* **Headers**: `Authorization: Bearer <token>`
* **Response (200 OK)**: Returns the list of proposed admin requests.
