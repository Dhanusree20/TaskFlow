import { getDatabaseStatus } from '../config/db.js';
import { checkSupabaseHealth } from '../config/supabase.js';

export const getHealth = async (req, res) => {
  const supabaseStatus = await checkSupabaseHealth();

  res.status(200).json({
    status: 'success',
    message: 'TaskFlow API is running',
    database: getDatabaseStatus(),
    supabase: supabaseStatus,
  });
};
