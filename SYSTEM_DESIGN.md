# System Architecture & Design Specification

This document details the core logistics calculation, routing, and lifecycle states behavior of the Last-Mile Delivery Tracker.

---

## 1. Rate Calculation Engine

The rate calculation engine computes delivery charges dynamically based on physical dimensions, routing parameters, and active configuration rate cards:
- **Volumetric weight**: Packages are charged based on space consumption using the industry standard cubic divisor:
  $$\text{Volumetric Weight} = \frac{\text{Length (cm)} \times \text{Breadth (cm)} \times \text{Height (cm)}}{5000}$$
- **Billable Weight Rule**: The engine chooses the maximum value between the physical actual weight and the volumetric weight.
- **Base Pricing**: The billing weight is multiplied by the applied rate-per-kg configured on the active `RateCard` matching the order classification (`B2B` or `B2C`). Surcharge s are added for cash on delivery (`COD`) parameters.

**Key Design Assumption**: Charges are calculated based on dimensions. For customer bookings, rates are locked immediately at booking. For admin bookings, rates are initially estimated. The delivery charge is **strictly locked** once pickup weight verification is completed by the agent, preventing recalculations during downstream transit failures or customer reschedules.

---

## 2. Zone Detection Approach

Zones are modeled geographically in the database as a set of unique name records mapped in a Many-to-One relationship to areas (pincodes).
- **Lookup flow**: On pricing calculation, the engine queries the `ZoneArea` mappings matching the order's `pickupPincode` and `dropPincode` to resolve their respective `Zone` links.
- **Zone Relation**:
  - If both locations resolve to the same zone ID, the shipment is classified as an **Intra-Zone** delivery, applying the lower intra-zone base rate.
  - If they map to different zone IDs, the shipment is classified as an **Inter-Zone** delivery, applying the inter-zone base rate.
- **Fail-Safe Validation**: If either pincode cannot be resolved to a mapped zone area in the database, the engine throws a validation error and aborts.

---

## 3. Auto-Assignment Logic

The auto-assignment router dispatches shipments to qualified delivery agents:
- **Filtering Candidates**: The algorithm queries agent profiles located in the zone matching the order's `pickupZoneId` where:
  - `verificationStatus` is `APPROVED`
  - `availability` is `true` (indicating they are free)
- **Workload Load-Balancing**: If multiple agents qualify, the router counts each agent's active (non-terminal) shipments. It assigns the order to the agent with the lowest active workload to distribute tasks evenly.
- **Fallback Queue**: If no approved, free agents reside in the pickup zone, the system sets the order's `pendingAssignment = true` status. The order status remains `PLACED` (Created), and the transaction logs an audit log: `"Awaiting agent — none free in zone"`.
- **Retry-on-Availability**: When an agent completes a shipment (transitions to `DELIVERED` or `FAILED`), their availability resets to `true`. This action triggers a database hook that retrieves the oldest pending order in that agent's zone. If one exists, the system immediately runs `assignAgent` to assign it to them.

**Key Design Assumption**: Route mapping uses zone load balancing. The auto-assignment engine operates on workload balances in the agent's current zone rather than real-time GPS locations.

---

## 4. Failed-Delivery & Reschedule Handling

Shipments that encounter delivery exceptions are routed through a failure-recovery lifecycle:
- **Failure State**: Delivery agents can transition shipments to `FAILED` from any non-terminal state. Flipped status frees the agent's availability back to `true` and triggers the pending-assignment retry hook.
- **Rescheduling**: Customers can reschedule a failed shipment by providing a future date. The reschedule endpoint:
  - Increments `rescheduleCount` on the order.
  - Sets the status back to `PLACED` (Created) and resets `assignedAgentId = null`.
  - Chronologically appends a history audit entry.
  - Triggers the auto-assignment engine to dispatch the order to a free agent.
- **Capping Constraint**: Reschedules are capped at a maximum of **3 attempts**. A 4th attempt is blocked.

**Key Design Assumption**: The 3-attempt limit is strictly enforced. The pricing charge remains locked at the verified rate; no new rates are computed during rescheduling.
