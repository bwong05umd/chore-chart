// Shared application types for Choart.
//
// Re-exports the generated Supabase database types plus small convenience
// aliases for the rows the app touches most. Regenerate database.ts with
// `supabase gen types typescript` (or the Supabase MCP) whenever the schema
// changes.

import type { Database, Tables, Enums } from './database';

export type { Database, Json } from './database';
export { Constants } from './database';

// Row aliases
export type Profile = Tables<'profiles'>;
export type Household = Tables<'households'>;
export type HouseholdMember = Tables<'household_members'>;
export type Chore = Tables<'chores'>;
export type ChoreCompletion = Tables<'chore_completions'>;
export type Streak = Tables<'streaks'>;
export type HouseMeter = Tables<'house_meter'>;
export type Cosmetic = Tables<'cosmetics'>;
export type UserCosmetic = Tables<'user_cosmetics'>;
export type HouseCosmetic = Tables<'house_cosmetics'>;
export type SpinHistory = Tables<'spin_history'>;
export type Animal = Tables<'animals'>;
export type UserAnimal = Tables<'user_animals'>;

// Enum aliases
export type Cadence = Enums<'cadence_type'>;
export type AssignmentType = Enums<'assignment_type'>;
export type MemberRole = Enums<'member_role'>;
export type MeterMood = Enums<'meter_mood'>;
export type CosmeticTarget = Enums<'cosmetic_target'>;
export type CosmeticRarity = Enums<'cosmetic_rarity'>;
export type CosmeticSource = Enums<'cosmetic_source'>;

export type { Tables, TablesInsert, TablesUpdate, Enums } from './database';
export type { Database as DB } from './database';

// Re-export the Database generic for the typed Supabase client.
export type AppDatabase = Database;
