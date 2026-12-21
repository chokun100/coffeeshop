import type { auth } from "@coffeeshop/auth";
import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

export const authClient = createAuthClient({
	baseURL:
		process.env.NEXT_PUBLIC_SERVER_URL && process.env.NEXT_PUBLIC_SERVER_URL.trim()
			? process.env.NEXT_PUBLIC_SERVER_URL.trim()
			: undefined,
	plugins: [inferAdditionalFields<typeof auth>()],
});
