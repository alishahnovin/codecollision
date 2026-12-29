/*
	Angles are relative to the track at the player's own position:
	
	0 is forward along the track, 180 is backwards,
	90 is toward the inner wall, -90 is toward the outer wall.
	
	The first player to complete a lap and cross the line wins.
*/
class RollerDerbyStrategy extends Strategy
{
	execute //Return Power (0-100), and Angle (0 is forward, 90 is inward, -90 is outward, 180 is backwards)
	({
		id, //Represents the player on the track (1,2,3)
		position, // { x, y, progress, lane }  progress: laps (1 = finished), lane: 0 inner wall - 1 outer wall
		field, // { width, height, innerRadius, outerRadius (wall corner radii), length (one lap), playerRadius }
		teamMates, // [ {id, isTeamMate, angle, distance, x, y, progress, lane} ]
		otherTeam, // [ {id, isTeamMate, angle, distance, x, y, progress, lane} ]
		closest, // the other player (either team) nearest to you
		furthest, // the other player (either team) farthest from you
		leader, // the other player (either team) farthest along the track
	})
	{
		return { angle:0, power: 10 };
	};
};
