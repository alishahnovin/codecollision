/*
	Angles are relative to the hole, from where the piece sits:
	
	At the hole: Angle = 0
	Away from the hole: Angle = 180
	Left of the hole: Angle = 90
	Right of the hole: Angle = -90
*/
class CrokinoleStrategy extends Strategy
{
	execute //Return Power (0-100), and Angle (0 is at the hole, 90 is left, -90 is right, 180 is away from the hole)
	({
		id, //Represents the piece (1 to 5)
		position, // { x, y }
		field, // { radius, holeRadius, pieceRadius, pegRadius }
		hole, // {angle, distance, x, y}
		pegs, // [ {angle, distance, x, y} ]
		teamMates, // [ {id, angle, distance, x, y, holeDistance} ]
		otherTeam, // [ {id, angle, distance, x, y, holeDistance} ]
		ownScore, // pieces your team has sunk
		otherScore // pieces the other team has sunk
	})
	{
		return { angle:0, power: 10 };
	};
};
