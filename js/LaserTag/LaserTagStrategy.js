class LaserTagStrategy extends Strategy
{
	execute({ id, position, field, walls, teamMates, otherTeam, ownScore, otherScore })
	{
		return { angle: 0, power: 0, blastLaser: false, blastAngle: 0 };
	}
}
