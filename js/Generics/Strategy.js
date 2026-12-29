class Strategy
{
	size = false;
	constructor( )
	{
	}

	// Platform guarantee: a strategy can never feed NaN or Infinity into the physics.
	static Sanitize(result)
	{
		return {
			angle: Number.isFinite(result.angle) ? result.angle : 0,
			power: Number.isFinite(result.power) && Number.isFinite(result.angle) ? result.power : 0
		};
	}

	initSize(size)
	{
		if (!this.size)
		{
			this.size = size;
		}
	};
	
	execute()
	{
		return { angle:0, power: 10 };
	};
}