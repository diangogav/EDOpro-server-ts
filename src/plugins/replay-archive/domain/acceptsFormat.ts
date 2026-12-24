/** An empty list keeps every match; otherwise the ban list name must be in it (case-insensitive). */
export function acceptsFormat(formats: readonly string[], banListName: string): boolean {
	if (formats.length === 0) {
		return true;
	}
	const name = banListName.toLowerCase();

	return formats.some((format) => format.toLowerCase() === name);
}
