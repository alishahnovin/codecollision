// The crown is not a physical object: nothing bounces off it, and it follows the king.
class KingOfTheHillCrown extends GameObject
{
	radius = 20;
	holder = null;

	reset()
	{
		this.holder = null;
		super.reset();
	}

	// Draws the crown centered on (x, y), in canvas pixels.
	draw(context, x, y, width)
	{
		let half = width / 2;
		let height = width * 0.7;
		let top = y - height / 2;
		let bottom = y + height / 2;

		context.fillStyle = this.color;
		context.beginPath();
		context.moveTo(x - half, bottom);
		context.lineTo(x - half, top);
		context.lineTo(x - half / 2, y);
		context.lineTo(x, top);
		context.lineTo(x + half / 2, y);
		context.lineTo(x + half, top);
		context.lineTo(x + half, bottom);
		context.closePath();
		context.fill();
	}
}
