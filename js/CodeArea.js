// Minimal local code editor: a textarea with the few editing conveniences the game needs.
class CodeArea
{
	constructor(id)
	{
		this.element = document.createElement('textarea');
		this.element.id = id;
		this.element.spellcheck = false;
		this.element.wrap = 'off';
		this.element.setAttribute('autocapitalize', 'off');
		this.element.setAttribute('autocomplete', 'off');
		this.element.setAttribute('aria-label', 'Strategy code (press Escape, then Tab, to leave the editor)');
		let releaseTab = false;
		this.element.addEventListener('keydown', (event) => {
			if (event.key === 'Escape') { releaseTab = true; return; }
			if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) { return; }
			if (event.key === 'Tab' && !releaseTab)
			{
				event.preventDefault();
				this.insert('\t');
			}
			else if (event.key === 'Enter')
			{
				event.preventDefault();
				const before = this.element.value.slice(0, this.element.selectionStart);
				const indent = /^[\t ]*/.exec(before.slice(before.lastIndexOf('\n') + 1))[0];
				this.insert('\n' + indent + (/\{\s*$/.test(before) ? '\t' : ''));
			}
			releaseTab = false;
		});
	}
	
	insert(text)
	{
		this.element.setRangeText(text, this.element.selectionStart, this.element.selectionEnd, 'end');
	}
	
	getValue()
	{
		return this.element.value;
	}
	
	setValue(value)
	{
		this.element.value = value;
		this.element.setSelectionRange(0, 0);
		this.element.scrollTop = 0;
	}
}
