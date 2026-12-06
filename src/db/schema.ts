import { relations } from "drizzle-orm";
import { index, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    uid: text("uid").notNull().unique(),
    email: text("email").notNull(),
    displayName: text("display_name"),
    role: text("role").notNull().default("patient"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("users_email_idx").on(table.email),
    index("users_role_idx").on(table.role),
  ],
);

export const clinicStateSnapshots = pgTable("clinic_state_snapshots", {
  id: text("id").primaryKey(),
  payload: jsonb("payload").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const clinicAuthAccounts = pgTable(
  "clinic_auth_accounts",
  {
    id: text("id").primaryKey(),
    firebaseUid: text("firebase_uid").unique(),
    email: text("email").notNull().unique(),
    mobile: text("mobile"),
    fullName: text("full_name").notNull(),
    role: text("role").notNull(),
    passwordHash: text("password_hash").notNull(),
    profileJson: jsonb("profile_json").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("clinic_auth_accounts_role_idx").on(table.role),
    index("clinic_auth_accounts_mobile_idx").on(table.mobile),
  ],
);

export const clinicPaymentOrders = pgTable(
  "clinic_payment_orders",
  {
    orderId: text("order_id").primaryKey(),
    appointmentId: text("appointment_id"),
    deliveryId: text("delivery_id"),
    userId: text("user_id").notNull(),
    amountInr: integer("amount_inr").notNull(),
    currency: text("currency").notNull().default("INR"),
    status: text("status").notNull(),
    paymentId: text("payment_id"),
    mode: text("mode").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("clinic_payment_orders_user_idx").on(table.userId),
    index("clinic_payment_orders_appointment_idx").on(table.appointmentId),
    index("clinic_payment_orders_status_idx").on(table.status),
    index("clinic_payment_orders_created_idx").on(table.createdAt),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  authAccounts: many(clinicAuthAccounts),
}));

export const clinicAuthAccountsRelations = relations(clinicAuthAccounts, ({ one }) => ({
  firebaseUser: one(users, {
    fields: [clinicAuthAccounts.firebaseUid],
    references: [users.uid],
  }),
}));
