class RandomLaserTagRealTime extends LaserTagStrategy
{
	static strategy = CodeCollision.Register(this);
	execute()
	{
		return { angle: Math.random() * 360 - 180, power: Math.random() * 100,
			blastLaser: true, blastAngle: Math.random() * 360 - 180 };
	}
}
