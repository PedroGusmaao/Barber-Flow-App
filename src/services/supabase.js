import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Troca pelos dados do seu projeto BarberFlow no Supabase
const supabaseUrl = 'https://unzywmexjrwvbbxavciq.supabase.co';
const supabaseKey = 'sb_publishable_DqqWeg1ZQXynR98xairNfg_xcyWARYe';

export const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
    },
});