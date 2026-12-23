
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://lfihfusefulrrzvchfht.supabase.co';
const supabaseKey = 'sb_publishable_qv87CFHf8fLH-lDNVM5S7A_xhkvlsBe';

export const supabase = createClient(supabaseUrl, supabaseKey);