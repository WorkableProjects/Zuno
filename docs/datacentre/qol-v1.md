# Cold Aisle — Quality of Life Features v1

**File:** `qol-v1.md`  
**Status:** Proposed QoL ideas  
**Scope:** Additional quality-of-life improvements for Cold Aisle. This document is a brainstorming/specification draft and does not modify the master plan or README.

---

## 1. Building and Cabling QoL

### 1.1 Auto-Connect Cables

A one-click feature that automatically connects compatible components.

- Detect available power and network ports.
- Select an appropriate cable type and length.
- Route cables through sensible paths rather than through objects.
- Avoid collisions and unnecessary cable crossings.
- Connect compatible switches, PDUs, servers, and other hardware.
- Highlight anything that could not be connected and explain why.
- Preview proposed connections before applying them.
- Provide a one-click Undo action.

Offer three connection modes:

- `Power Only`
- `Network Only`
- `All Connections`

Auto-Connect must respect compatibility, port capacity, power limits, network topology, and the existing rack/cabling rules. It must never silently create an invalid connection.

### 1.2 Cable Management

A companion feature to Auto-Connect that improves cable organization.

- Automatically bundle related cables.
- Apply configurable cable colors or category labels.
- Label both cable endpoints.
- Group cables by rack, network, or power source.
- Identify excessively long, crossed, or poorly routed cables.
- Preserve readable access to ports and service areas.

### 1.3 Duplicate Rack Configuration

Allow the player to select an existing rack and duplicate its configuration.

The duplicated configuration may include:

- Hardware arrangement.
- Network connections.
- Power configuration.
- Cooling configuration.
- Cable routing.

Before applying the duplicate, check whether the required components, ports, power capacity, cooling capacity, and physical space are available. Clearly identify anything missing or incompatible.

### 1.4 Quick Hardware Replacement

Allow the player to select an installed component and choose `Replace`.

The system should:

- Identify compatible replacement parts.
- Show matching items in available inventory.
- Allow the player to select an upgrade or replacement.
- Preserve compatible existing connections where possible.
- Highlight connections or configurations that need attention.
- Show expected changes to performance, power, heat, capacity, and reliability before confirming.

### 1.5 Quick Install / Batch Install

Allow players to select multiple compatible machines and install a shared configuration or approved set of components.

This should reduce repetitive work at scale without removing the hands-on building experience. Batch actions must show a preview, identify exceptions, and allow the player to approve or cancel the operation.

---

## 2. Organization and Layout QoL

### 2.1 Auto-Arrange Presets

The master plan already includes Auto-Arrange / Optimal Position, including per-category toggles, powered-off staging, and Undo. Expand it with selectable layout objectives:

| Preset | Purpose |
|---|---|
| **Optimal Position** | General-purpose balanced arrangement. |
| **Maximum Cooling** | Prioritizes airflow and thermal performance. |
| **Cable Efficiency** | Reduces cable distance and routing complexity. |
| **Maintenance Access** | Keeps components and service areas accessible. |
| **Expansion Ready** | Reserves space for future equipment. |
| **Power Efficiency** | Organizes equipment around available power infrastructure. |

Every preset must respect collision, rack capacity, service clearance, cooling, and power constraints. Show a preview before applying changes.

### 2.2 Layout Snapshots

Allow the player to save room or datacentre layouts and switch between saved configurations.

Example layouts:

- Standard production layout.
- High-capacity layout.
- Maintenance layout.
- Expansion layout.

A snapshot should record object placement and supported configuration data, but should not duplicate or create owned inventory. Switching layouts must clearly handle objects that have been sold, moved, or are no longer available.

### 2.3 Multi-Select Objects

Allow the player to select multiple objects using Shift, controller selection, or a dedicated selection tool.

Supported group actions:

- Move together.
- Rotate together.
- Duplicate together.
- Delete or store together, with confirmation where appropriate.
- Apply compatible settings together.

Selection should show which objects are included and which cannot participate in a chosen action.

### 2.4 Search and Locate

Provide a facility-wide search for installed equipment and objects.

For example, searching for `GPU` should highlight matching components, show their rack or room location, and expose useful status information such as condition, temperature, and utilization where supported.

### 2.5 Automatic Space Planning

Before purchasing or installing equipment, preview whether it will physically fit and whether the installation is viable.

Show:

- Required floor space.
- Power requirements.
- Cooling requirements.
- Rack capacity.
- Network or port requirements.
- Maintenance clearances.

The planner should identify the reason an installation cannot proceed and suggest viable alternatives without automatically purchasing anything.

---

## 3. Inventory and Logistics QoL

### 3.1 Smart Unpacking

When a delivery arrives, offer several unpacking options:

- Unpack normally.
- Unpack everything.
- Sort by category.
- Sort by destination.
- Send items to a designated storage area.

Preserve physical delivery and unpacking mechanics. The player should still be able to handle individual boxes manually.

### 3.2 Shopping List

Generate a shopping list of missing components for a selected build, machine, or blueprint.

Compare relevant offers from:

- Local stores.
- Online retailers.
- Dutch's offers.
- Used or refurbished inventory.

Show total cost, compatibility, condition, warranty, shipping cost, and estimated delivery before ordering.

### 3.3 Automatic Restocking

Allow players to set minimum inventory thresholds.

Example:

> When Cat6 cable inventory falls below 10, notify me or request approval for an order.

Purchases should support configurable permissions. The system must not silently spend money unless the player has explicitly enabled an appropriate automatic-purchase rule with a budget and limits.

### 3.4 Delivery Scheduling

Allow players to consolidate orders and choose between:

- Cheapest delivery.
- Fastest delivery.
- Consolidated delivery.
- Freight delivery.

Show delivery cost, ETA, handling requirements, and any effect on the existing shipping queue.

### 3.5 Inventory Presets

Allow players to create named storage categories, such as:

- `Server Maintenance`
- `Networking`
- `Emergency Repairs`
- `Spare Hardware`

Presets should help sort and locate items, not create extra inventory or bypass storage limits.

---

## 4. Management and Automation QoL

### 4.1 Maintenance Scheduler

Allow players or staff to schedule routine maintenance, including:

- Dust removal.
- Fan replacement.
- Thermal checks.
- Cable inspections.
- Hardware health checks.

Show upcoming maintenance, estimated downtime, required parts, and expected costs.

### 4.2 Staff Assignment Presets

Allow players to create reusable staff task configurations.

Example — `Night Shift`:

- One technician monitors hardware.
- One technician handles maintenance.
- One employee monitors network faults.

Presets must respect staff qualifications, availability, morale, wages, and the existing staff hierarchy. They must not assign employees to work they are not qualified or equipped to perform.

### 4.3 Automatic Fault Resolution

Allow staff and automation systems to resolve supported minor problems under player-defined permissions.

Example permission settings:

| Fault | Suggested default |
|---|---|
| Minor temperature warning | Automatic |
| Dust accumulation | Automatic |
| Failed fan | Ask first |
| PSU replacement | Ask first |
| Major power fault | Manual |

Critical failures, safety risks, and major infrastructure changes should require explicit player involvement unless a later, clearly unlocked automation capability specifically supports them.

### 4.4 Bulk Server Configuration

Allow common settings to be applied across multiple machines, such as:

- Power limits.
- Network settings.
- Model deployment.
- Operating configuration.
- Cooling profiles.

Show a change preview and identify machines that are incompatible with the selected configuration.

### 4.5 Work Queue

Provide a unified queue showing:

- Pending deliveries.
- Unfinished assembly.
- Maintenance tasks.
- Staff assignments.
- Research.
- Training.
- Construction.

Allow the player to reprioritize tasks without opening several separate interfaces. Queue entries must link back to the relevant machine, person, location, or system.

---

## 5. Interface and Everyday QoL

### 5.1 Global Search / Command Palette

Provide one shortcut that searches across the game.

Search for:

- Hardware.
- Staff.
- Apps.
- Stores.
- Properties.
- Research.
- Settings.
- Vehicles.

Where appropriate, results should provide contextual actions, such as locating an item, opening its details, or navigating to its management screen.

### 5.2 Notification Management

Separate notifications into categories and allow players to configure their importance.

| Category | Examples |
|---|---|
| **Critical** | Power failure, server outage. |
| **Important** | Delivery arrival, maintenance required. |
| **Informational** | Research completed, staff update. |
| **Optional** | Market news, promotions. |

Avoid constant low-value notifications. Players should be able to review relevant notifications later.

### 5.3 Recent Actions / Undo History

Provide a history of recent player actions and allow undo for supported operations.

Potential actions:

- Moving racks.
- Rearranging equipment.
- Changing configurations.
- Bulk cable connections.
- Applying layouts.

Undo must restore a valid prior state and must not reverse externalized or irreversible events such as completed deliveries, elapsed time, or market outcomes without an explicitly designed transaction rollback.

### 5.4 Contextual Recommendations

When looking at an object, display useful actions based on its current state.

Example — a server:

`Inspect | Maintain | Upgrade | Replace | Configure | Power Off`

Do not force players to search through unrelated menus to perform actions that are relevant to the selected object.

### 5.5 Saved Tool Loadouts

Allow players to save preferred tool configurations.

Example — a maintenance loadout containing:

- Screwdriver or power driver.
- Thermal scanner.
- Multimeter.

Loadouts should only equip tools the player owns and can currently access.

---

## 6. Recommended Priorities

| Priority | Feature | Reason |
|---:|---|---|
| 1 | Auto-Connect Cables | Removes repetitive wiring while preserving valid topology and power rules. |
| 2 | Auto-Arrange Presets | Makes facility organization easier and supports different operational goals. |
| 3 | Duplicate Rack Configuration | Saves substantial time when scaling facilities. |
| 4 | Smart Unpacking | Reduces inventory-management friction. |
| 5 | Shopping List | Connects blueprints, stores, and inventory. |
| 6 | Bulk Configuration | Prevents repetitive server setup. |
| 7 | Maintenance Scheduler | Makes long-term management manageable. |
| 8 | Global Search | Makes a large game easier to navigate. |

These are proposed priorities, not confirmed implementation commitments.

---

## 7. Assistance Levels

QoL features should support three levels of assistance throughout Cold Aisle.

### 7.1 Manual

The player physically performs actions. This preserves the hands-on building experience and should remain a fully supported way to play.

### 7.2 Assisted

The game recommends actions, prepares configurations, routes cables, and provides previews. The player reviews and approves the result.

### 7.3 Automated

Unlocked skills, staff, and research allow supported recurring tasks to run independently, subject to player-defined rules, permissions, budgets, and system constraints.

### 7.4 Progression Guidance

Do not make basic QoL exclusively an endgame luxury.

**Accessible relatively early:**

- Basic Auto-Arrange.
- Basic cable assistance.
- Inventory sorting.
- Compatibility checks.
- Clear installation previews.

**Potential progression rewards:**

- Advanced cable routing.
- Bulk configuration.
- Automatic restocking.
- Predictive maintenance.
- Autonomous staff operations.
- Advanced work-queue automation.

QoL upgrades should reduce repetitive interactions without bypassing meaningful decisions, physical constraints, or the game's core progression.

---

## 8. Design and Technical Rules

- All actions must use the existing simulation command path: `validate → apply → emitReaction`.
- UI components must not mutate simulation state directly.
- Automated actions must obey the same compatibility, power, network, cooling, collision, inventory, and financial invariants as manual actions.
- Bulk operations must provide a preview, clearly report exceptions, and support cancellation before application.
- Provide Undo for reversible operations wherever practical.
- Use the existing deterministic seeded simulation for any automated decisions or generated outcomes.
- Automation must never create, duplicate, or destroy owned inventory silently.
- Preserve the existing Manual, Assisted, and Automated control options across keyboard, mouse, controller, touch, and the non-WebGL fallback.
- Do not add fake UI controls: every displayed action must be functional or clearly marked as unavailable.
- Avoid turning QoL into a collection of unrelated menus. Prefer contextual actions and shared tools.

---

## 9. Scope Note

This document is a collection of proposed QoL improvements. It does not replace or modify the master game plan, the existing Auto-Arrange specification, the Auto-Wire diagnostics requirements, or the 24 gameplay engines.

Before implementation, compare each feature against the current source code and existing plans. Identify what already exists, what is partially implemented, and what is genuinely new. Extend existing systems instead of creating duplicate implementations.
