// Every player skates straight ahead along the track at half power.
class justKeepSkating extends RollerDerbyStrategy
{
	static strategy = CodeCollision.Register(this); //REQUIRED
	
	execute()
	{
		return { angle: 0, power: 50 };
	}
}
