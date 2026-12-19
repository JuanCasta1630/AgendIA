import "server-only";

type RateLimitEntry = {
	count: number;
	expiresAt: number;
};

const requestsByClient = new Map<string, RateLimitEntry>();

export function getRateLimitRetryAfter(
	request: Request,
	bucket: string,
	maxRequests: number,
	windowMs: number,
) {
	const now = Date.now();
	if (requestsByClient.size > 1000) {
		for (const [key, entry] of requestsByClient) {
			if (entry.expiresAt <= now) requestsByClient.delete(key);
		}
	}

	const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
	const clientIp = request.headers.get("x-real-ip")?.trim() || forwardedFor || "unknown";
	const key = `${bucket}:${clientIp}`;
	const current = requestsByClient.get(key);

	if (!current || current.expiresAt <= now) {
		requestsByClient.set(key, { count: 1, expiresAt: now + windowMs });
		return null;
	}

	if (current.count >= maxRequests) {
		return Math.max(1, Math.ceil((current.expiresAt - now) / 1000));
	}

	current.count += 1;
	return null;
}
