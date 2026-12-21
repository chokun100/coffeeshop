import { redirect } from "next/navigation";
import Dashboard from "./dashboard";
import { headers } from "next/headers";
import { authClient } from "@/lib/auth-client";

export default async function DashboardPage() {
	let session: Awaited<ReturnType<typeof authClient.getSession>> | null = null;
	try {
		session = await authClient.getSession({
			fetchOptions: {
				headers: await headers(),
			},
		});
	} catch {
		redirect("/login");
	}

	if (!session?.data?.user) {
		redirect("/login");
	}

	return (
		<div className="mx-auto max-w-5xl px-4 py-8 space-y-6">
			<div>
				<h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
				<p className="text-sm text-neutral-500 mt-1">
					Welcome back, <span className="font-medium text-neutral-800">{session.data.user.name}</span>
				</p>
			</div>
			<Dashboard session={session.data} />
		</div>
	);
}
