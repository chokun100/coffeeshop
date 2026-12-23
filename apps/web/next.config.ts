import type { NextConfig } from "next";

const apiTarget =
	process.env.API_PROXY_TARGET ||
	process.env.NEXT_PUBLIC_SERVER_URL ||
	"http://localhost:3000";

const nextConfig: NextConfig = {
	typedRoutes: true,
	reactCompiler: true,
	async rewrites() {
		return [
			{
				source: "/api/:path*",
				destination: `${apiTarget}/api/:path*`,
			},
		];
	},
};

export default nextConfig;
