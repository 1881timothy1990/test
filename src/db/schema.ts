import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Commander'),
  avatarId: text('avatar_id').notNull().default('tank_ace'),
  xp: integer('xp').notNull().default(0),
  playerLevel: integer('player_level').notNull().default(1),
  role: text('role').notNull().default('user'), // 'user' | 'moderator' | 'admin'
  isBanned: boolean('is_banned').notNull().default(false),
  banReason: text('ban_reason'),
  eloRating: integer('elo_rating').notNull().default(1200),
  wins: integer('wins').notNull().default(0),
  losses: integer('losses').notNull().default(0),
  lastLoginAt: timestamp('last_login_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const matches = pgTable('matches', {
  id: serial('id').primaryKey(),
  roomCode: text('room_code').notNull(),
  scenarioId: text('scenario_id').notNull(),
  mode: text('mode').notNull().default('online'),
  winnerFaction: text('winner_faction').notNull(),
  playerFaction: text('player_faction').notNull().default('AFU'),
  didWin: boolean('did_win'),
  eloDelta: integer('elo_delta').notNull().default(0),
  xpDelta: integer('xp_delta').notNull().default(0),
  durationSeconds: integer('duration_seconds').notNull().default(0),
  playerUid: text('player_uid').references(() => users.uid),
  unitsDestroyed: integer('units_destroyed').notNull().default(0),
  unitsLost: integer('units_lost').notNull().default(0),
  totalDamageDealt: integer('total_damage_dealt').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

export const commanderLoadouts = pgTable('commander_loadouts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  name: text('name').notNull(),
  preferredFaction: text('preferred_faction').notNull(),
  preferredScenario: text('preferred_scenario').notNull(),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUid: text('actor_uid'),
  actorEmail: text('actor_email'),
  action: text('action').notNull(),
  severity: text('severity').notNull().default('info'), // 'info' | 'warn' | 'security'
  targetUid: text('target_uid'),
  ipAddress: text('ip_address'),
  details: text('details').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  matches: many(matches),
  loadouts: many(commanderLoadouts),
}));

export const matchesRelations = relations(matches, ({ one }) => ({
  commander: one(users, {
    fields: [matches.playerUid],
    references: [users.uid],
  }),
}));

export const commanderLoadoutsRelations = relations(commanderLoadouts, ({ one }) => ({
  owner: one(users, {
    fields: [commanderLoadouts.userId],
    references: [users.id],
  }),
}));
