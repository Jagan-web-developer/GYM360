# GYM 360 — Role & Permission Matrix

Every role has an independent dashboard directory (`/<role>/index.html`), role-specific navigation menu, and database-enforced PostgreSQL RLS policies.

| Capability / Module | Super Admin | Gym Admin | Branch Mgr | Trainer | Receptionist | Accountant | Inventory Mgr | Staff | Member |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| SaaS Gyms, Trials, Subscriptions, Platform Audit | Full | - | - | - | - | - | - | - | - |
| Branches & Gym Settings | View | Full | Own Branch | - | - | - | - | - | - |
| Member CRUD, Health Consent, Transfer | Tenant View | Full | Branch | Assigned Only | Register / View | View | - | - | Self Only |
| Memberships, Freeze, Upgrade, Coupons | View | Full | Branch | - | Renew / View | View | - | - | Self Renew |
| Attendance Check-In/Out & Biometric | View | Full | Branch | Self / Trainees | Full Desk | - | - | Self | Self QR |
| CRM & Lead Pipeline | View | Full | Branch | - | Full | - | - | - | - |
| Workouts & Exercise Library | - | Full | View | Assigned + Create | - | - | - | - | View Own + Log |
| Diet & Nutrition Planner | - | View | View | Assigned + Create | - | - | - | - | View Own + Log |
| Body Assessments & Progress Photos | - | Admin View | View | Assigned Only | - | - | - | - | Self Only |
| E-Commerce Catalog & POS Billing | View | Full | Branch | - | POS / Orders | Audit | Full Products | - | Shop / Orders |
| Inventory, Batches, Suppliers & POs | - | Full | Branch | - | - | Audit | Full | - | - |
| Dynamic Service Builder & Bookings | - | Full | Branch | Assigned Slots | Book / Desk | View | - | - | Book Self |
| Equipment Maintenance & Lockers | - | Full | Full | Report Issue | Allocate Locker | View | - | Maintenance | Own Locker |
| Billing, GST, Income/Expense, P&L | SaaS Billing | Full | Branch View | Commissions | Receipts / Collect | Full | PO Invoices | - | Own Invoices |
| Staff & Payroll | - | Full | Branch | Own Payslip | - | Full Payroll | - | Own Payslip | - |
| AI Intelligence Suite | Limits / Usage | Full | Branch AI | Workout/Diet AI | - | Forecast AI | Inventory AI | - | Fitness/Diet Chat |
| Support Tickets | Platform Tickets | Gym Tickets | Branch Tickets | Assigned | Front Desk | Billing | - | View | Own Tickets |
