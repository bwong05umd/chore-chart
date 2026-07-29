export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      animals: {
        Row: {
          created_at: string
          id: string
          is_spinnable: boolean
          key: string
          name: string
          rarity: Database["public"]["Enums"]["cosmetic_rarity"]
          weight: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_spinnable?: boolean
          key: string
          name: string
          rarity?: Database["public"]["Enums"]["cosmetic_rarity"]
          weight?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_spinnable?: boolean
          key?: string
          name?: string
          rarity?: Database["public"]["Enums"]["cosmetic_rarity"]
          weight?: number
        }
        Relationships: []
      }
      chore_completions: {
        Row: {
          chore_id: string
          completed_at: string
          completed_by: string
          household_id: string
          id: string
          period_start: string
        }
        Insert: {
          chore_id: string
          completed_at?: string
          completed_by: string
          household_id: string
          id?: string
          period_start: string
        }
        Update: {
          chore_id?: string
          completed_at?: string
          completed_by?: string
          household_id?: string
          id?: string
          period_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "chore_completions_chore_id_fkey"
            columns: ["chore_id"]
            isOneToOne: false
            referencedRelation: "chores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_completions_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_completions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      chores: {
        Row: {
          assignment_type: Database["public"]["Enums"]["assignment_type"]
          cadence: Database["public"]["Enums"]["cadence_type"]
          created_at: string
          created_by: string | null
          current_assignee: string | null
          current_period_start: string
          household_id: string
          icon: string | null
          id: string
          is_active: boolean
          rotation_index: number
          rotation_order: string[]
          title: string
          updated_at: string
        }
        Insert: {
          assignment_type: Database["public"]["Enums"]["assignment_type"]
          cadence: Database["public"]["Enums"]["cadence_type"]
          created_at?: string
          created_by?: string | null
          current_assignee?: string | null
          current_period_start?: string
          household_id: string
          icon?: string | null
          id?: string
          is_active?: boolean
          rotation_index?: number
          rotation_order?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          assignment_type?: Database["public"]["Enums"]["assignment_type"]
          cadence?: Database["public"]["Enums"]["cadence_type"]
          created_at?: string
          created_by?: string | null
          current_assignee?: string | null
          current_period_start?: string
          household_id?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          rotation_index?: number
          rotation_order?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chores_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chores_current_assignee_fkey"
            columns: ["current_assignee"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chores_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      cosmetics: {
        Row: {
          asset_ref: string | null
          created_at: string
          id: string
          is_spinnable: boolean
          key: string
          name: string
          rarity: Database["public"]["Enums"]["cosmetic_rarity"]
          slot: string
          target: Database["public"]["Enums"]["cosmetic_target"]
          weight: number
        }
        Insert: {
          asset_ref?: string | null
          created_at?: string
          id?: string
          is_spinnable?: boolean
          key: string
          name: string
          rarity?: Database["public"]["Enums"]["cosmetic_rarity"]
          slot: string
          target: Database["public"]["Enums"]["cosmetic_target"]
          weight?: number
        }
        Update: {
          asset_ref?: string | null
          created_at?: string
          id?: string
          is_spinnable?: boolean
          key?: string
          name?: string
          rarity?: Database["public"]["Enums"]["cosmetic_rarity"]
          slot?: string
          target?: Database["public"]["Enums"]["cosmetic_target"]
          weight?: number
        }
        Relationships: []
      }
      house_cosmetics: {
        Row: {
          acquired_at: string
          acquired_by: string | null
          cosmetic_id: string
          equipped: boolean
          household_id: string
          id: string
        }
        Insert: {
          acquired_at?: string
          acquired_by?: string | null
          cosmetic_id: string
          equipped?: boolean
          household_id: string
          id?: string
        }
        Update: {
          acquired_at?: string
          acquired_by?: string | null
          cosmetic_id?: string
          equipped?: boolean
          household_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "house_cosmetics_acquired_by_fkey"
            columns: ["acquired_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "house_cosmetics_cosmetic_id_fkey"
            columns: ["cosmetic_id"]
            isOneToOne: false
            referencedRelation: "cosmetics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "house_cosmetics_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      house_meter: {
        Row: {
          household_id: string
          last_decay_at: string
          mood: Database["public"]["Enums"]["meter_mood"]
          updated_at: string
          value: number
        }
        Insert: {
          household_id: string
          last_decay_at?: string
          mood?: Database["public"]["Enums"]["meter_mood"]
          updated_at?: string
          value?: number
        }
        Update: {
          household_id?: string
          last_decay_at?: string
          mood?: Database["public"]["Enums"]["meter_mood"]
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "house_meter_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: true
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      household_members: {
        Row: {
          household_id: string
          id: string
          joined_at: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Insert: {
          household_id: string
          id?: string
          joined_at?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Update: {
          household_id?: string
          id?: string
          joined_at?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_members_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "household_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          join_code: string
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          join_code?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          join_code?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "households_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          username: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      spin_history: {
        Row: {
          awarded_animal_id: string | null
          awarded_cosmetic_id: string | null
          household_id: string
          id: string
          spin_date: string
          spun_at: string
          user_id: string
        }
        Insert: {
          awarded_animal_id?: string | null
          awarded_cosmetic_id?: string | null
          household_id: string
          id?: string
          spin_date?: string
          spun_at?: string
          user_id: string
        }
        Update: {
          awarded_animal_id?: string | null
          awarded_cosmetic_id?: string | null
          household_id?: string
          id?: string
          spin_date?: string
          spun_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spin_history_awarded_animal_id_fkey"
            columns: ["awarded_animal_id"]
            isOneToOne: false
            referencedRelation: "animals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spin_history_awarded_cosmetic_id_fkey"
            columns: ["awarded_cosmetic_id"]
            isOneToOne: false
            referencedRelation: "cosmetics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spin_history_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spin_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      streaks: {
        Row: {
          animal_spins_available: number
          current_streak: number
          household_id: string
          id: string
          last_completed_on: string | null
          longest_streak: number
          lost_on: string | null
          lost_streak: number
          updated_at: string
          user_id: string
        }
        Insert: {
          animal_spins_available?: number
          current_streak?: number
          household_id: string
          id?: string
          last_completed_on?: string | null
          longest_streak?: number
          lost_on?: string | null
          lost_streak?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          animal_spins_available?: number
          current_streak?: number
          household_id?: string
          id?: string
          last_completed_on?: string | null
          longest_streak?: number
          lost_on?: string | null
          lost_streak?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "streaks_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "streaks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_animals: {
        Row: {
          acquired_at: string
          animal_id: string
          id: string
          selected: boolean
          source: Database["public"]["Enums"]["cosmetic_source"]
          user_id: string
        }
        Insert: {
          acquired_at?: string
          animal_id: string
          id?: string
          selected?: boolean
          source?: Database["public"]["Enums"]["cosmetic_source"]
          user_id: string
        }
        Update: {
          acquired_at?: string
          animal_id?: string
          id?: string
          selected?: boolean
          source?: Database["public"]["Enums"]["cosmetic_source"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_animals_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: false
            referencedRelation: "animals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_animals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_cosmetics: {
        Row: {
          acquired_at: string
          cosmetic_id: string
          equipped: boolean
          id: string
          source: Database["public"]["Enums"]["cosmetic_source"]
          user_id: string
        }
        Insert: {
          acquired_at?: string
          cosmetic_id: string
          equipped?: boolean
          id?: string
          source?: Database["public"]["Enums"]["cosmetic_source"]
          user_id: string
        }
        Update: {
          acquired_at?: string
          cosmetic_id?: string
          equipped?: boolean
          id?: string
          source?: Database["public"]["Enums"]["cosmetic_source"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_cosmetics_cosmetic_id_fkey"
            columns: ["cosmetic_id"]
            isOneToOne: false
            referencedRelation: "cosmetics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_cosmetics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      complete_chore: {
        Args: { p_chore_id: string }
        Returns: {
          household_id: string
          last_decay_at: string
          mood: Database["public"]["Enums"]["meter_mood"]
          updated_at: string
          value: number
        }
        SetofOptions: {
          from: "*"
          to: "house_meter"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_household: {
        Args: { p_name: string }
        Returns: {
          created_at: string
          created_by: string | null
          id: string
          join_code: string
          name: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "households"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      accessory_spin: { Args: never; Returns: Json }
      animal_spin: { Args: never; Returns: Json }
      grant_animal_spins: {
        Args: { p_user_id: string; p_household_id: string; p_count: number }
        Returns: number
      }
      restore_streak_for: {
        Args: { p_user_id: string; p_household_id: string }
        Returns: Json
      }
      streak_restore_status: { Args: { p_household_id: string }; Returns: Json }
      dev_grant_animal_spins: { Args: { p_count?: number }; Returns: number }
      dev_reset_accessory_spin: { Args: never; Returns: undefined }
      dev_reset_rewards: { Args: never; Returns: undefined }
      dev_set_streak: { Args: { p_streak: number }; Returns: number }
      gen_join_code: { Args: never; Returns: string }
      grant_starter_animal: { Args: never; Returns: undefined }
      is_household_member: { Args: { hid: string }; Returns: boolean }
      is_household_owner: { Args: { hid: string }; Returns: boolean }
      join_household_by_code: {
        Args: { p_code: string }
        Returns: {
          created_at: string
          created_by: string | null
          id: string
          join_code: string
          name: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "households"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      period_start_for: {
        Args: {
          p_cadence: Database["public"]["Enums"]["cadence_type"]
          p_day?: string
        }
        Returns: string
      }
      resolve_rotations: { Args: { p_household_id: string }; Returns: number }
      uncomplete_chore: {
        Args: { p_chore_id: string }
        Returns: {
          household_id: string
          last_decay_at: string
          mood: Database["public"]["Enums"]["meter_mood"]
          updated_at: string
          value: number
        }
        SetofOptions: {
          from: "*"
          to: "house_meter"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      assignment_type: "fixed" | "rotating" | "claimable"
      cadence_type: "daily" | "weekly"
      cosmetic_rarity: "common" | "uncommon" | "rare" | "epic" | "legendary"
      cosmetic_source: "spin" | "starter"
      cosmetic_target: "avatar" | "house"
      member_role: "owner" | "member"
      meter_mood: "thriving" | "content" | "wilting"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      assignment_type: ["fixed", "rotating", "claimable"],
      cadence_type: ["daily", "weekly"],
      cosmetic_rarity: ["common", "uncommon", "rare", "epic", "legendary"],
      cosmetic_source: ["spin", "starter"],
      cosmetic_target: ["avatar", "house"],
      member_role: ["owner", "member"],
      meter_mood: ["thriving", "content", "wilting"],
    },
  },
} as const
