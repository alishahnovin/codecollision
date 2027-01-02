/*
	Angles are seen from your own side, with gravity pulling down:

	Toward the net: Angle = 0
	Straight up: Angle = 90
	Toward your back wall: Angle = 180

	Nobody can aim into the floor: a negative angle is flattened to 0 or 180.
*/
class VolleyballStrategy extends Strategy
{
	execute //Return Power (0-100), and Angle (0 to 180). Called every tick while this player is on the floor.
	({
		id, //Represents the player (1 to 3)
		position, // { x, y }: x from your back wall, y up from the floor
		field, // { width, height, netX, netHeight, gravity, playerRadius, ballRadius, maxJumpSpeed }
		ball, // { angle, distance, x, y, vx, vy }
		teamMates, // [ {id, angle, distance, x, y} ]
		otherTeam, // [ {id, angle, distance, x, y} ]
		ownScore, // points in this round
		otherScore,
		ownRounds, // rounds won
		otherRounds,
		isServing // true when the ball was tossed on your side
	})
	{
		return { angle:90, power: 10 };
	};
};
