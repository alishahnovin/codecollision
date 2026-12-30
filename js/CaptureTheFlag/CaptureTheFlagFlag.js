// A flag is not a physical object: nothing bounces off it, and it follows its holder.
class CaptureTheFlagFlag extends GameObject
{
	radius = 15;
	holder = null;

	reset()
	{
		this.holder = null;
		super.reset();
	}

	// Draws the stick centered on (x, y), in canvas pixels, with the pennant beside it pointing into the field.
	draw(context, x, y, height, scale)
	{
		let direction = this.isMirrored? -1 : 1;
		let width = height * 0.6;
		let top = y - height / 2;

		context.strokeStyle = this.color;
		context.fillStyle = this.color;
		context.lineCap = 'round';
		context.lineWidth = 4 * scale;
		context.beginPath();
		context.moveTo(x, top);
		context.lineTo(x, y + height / 2);
		context.stroke();

		context.beginPath();
		context.moveTo(x, top);
		context.lineTo(x + direction * width, top + height / 4);
		context.lineTo(x, top + height / 2);
		context.closePath();
		context.fill();
	}
}
