/** Where the replay files go. Keys are relative to the bucket. */
export interface ReplayObjectStore {
	put(key: string, body: Uint8Array, contentType: string): Promise<void>;
}
