import { R2ReplayObjectStore } from "./R2ReplayObjectStore";

const SETTINGS = {
	endpoint: "https://account.r2.cloudflarestorage.com/",
	bucket: "evolution-replays",
	accessKeyId: "key",
	secretAccessKey: "secret",
};

describe("R2ReplayObjectStore", () => {
	const realFetch = globalThis.fetch;
	let fetchMock: jest.Mock;

	beforeEach(() => {
		fetchMock = jest.fn(async () => new Response(null, { status: 200 }));
		globalThis.fetch = fetchMock as unknown as typeof fetch;
	});

	afterEach(() => {
		globalThis.fetch = realFetch;
	});

	it("sends a signed PUT to the object under the bucket", async () => {
		await new R2ReplayObjectStore(SETTINGS).put(
			"replays/2026/12/24/m/game-1.yrp",
			new Uint8Array([1, 2]),
			"application/octet-stream",
		);

		const request = fetchMock.mock.calls[0][0] as Request;
		expect(request.method).toBe("PUT");
		expect(request.url).toBe(
			"https://account.r2.cloudflarestorage.com/evolution-replays/replays/2026/12/24/m/game-1.yrp",
		);
		expect(request.headers.get("authorization")).toMatch(/^AWS4-HMAC-SHA256 Credential=key\//);
		expect(request.headers.get("content-type")).toBe("application/octet-stream");
	});

	it("throws when the bucket refuses the upload", async () => {
		fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));

		await expect(
			new R2ReplayObjectStore(SETTINGS).put(
				"replays/x.yrp",
				new Uint8Array([1]),
				"application/octet-stream",
			),
		).rejects.toThrow("R2 PUT replays/x.yrp failed with 403");
	});
});
