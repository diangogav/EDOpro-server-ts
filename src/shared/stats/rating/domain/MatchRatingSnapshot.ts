import { Rating } from "./Rating";

export class MatchRatingSnapshot {
	private readonly ratings: ReadonlyMap<string, Rating>;
	public readonly rankId: string;

	private constructor(ratings: ReadonlyMap<string, Rating>, rankId: string) {
		this.ratings = ratings;
		this.rankId = rankId;
	}

	static create(ratings: ReadonlyMap<string, Rating>, rankId: string): MatchRatingSnapshot {
		return new MatchRatingSnapshot(new Map(ratings), rankId);
	}

	ratingFor(userId: string): Rating | undefined {
		return this.ratings.get(userId);
	}
}
