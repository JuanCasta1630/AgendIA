import "server-only";

import { createClient } from "@supabase/supabase-js";

export function getSupabaseAdminClient() {
	const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
	const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

	if (!url || !secretKey) {
		throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
	}

	return createClient(url, secretKey, {
		auth: {
			autoRefreshToken: false,
			persistSession: false,
		},
	});
}
