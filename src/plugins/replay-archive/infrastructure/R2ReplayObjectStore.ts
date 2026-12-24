import { AwsClient } from "aws4fetch";

import { ReplayObjectStore } from "../domain/ReplayObjectStore";

export type R2Settings = {
	endpoint: string;
	bucket: string;
	accessKeyId: string;
	secretAccessKey: string;
};

/** Uploads to an R2 bucket through its S3 API with a signed PUT. */
export class R2ReplayObjectStore implements ReplayObjectStore {
	private readonly client: AwsClient;
	private readonly baseUrl: string;

	public constructor(settings: R2Settings) {
		this.client = new AwsClient({
			accessKeyId: settings.accessKeyId,
			secretAccessKey: settings.secretAccessKey,
			service: "s3",
			region: "auto",
		});
		this.baseUrl = `${settings.endpoint.replace(/\/+$/, "")}/${settings.bucket}`;
	}

	public async put(key: string, body: Uint8Array, contentType: string): Promise<void> {
		const response = await this.client.fetch(`${this.baseUrl}/${key}`, {
			method: "PUT",
			body: new Uint8Array(body),
			headers: { "content-type": contentType },
		});
		if (!response.ok) {
			throw new Error(`R2 PUT ${key} failed with ${response.status}`);
		}
	}
}
