import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	// A small production image (see Dockerfile).
	output: "standalone",
	poweredByHeader: false,
};

export default nextConfig;
