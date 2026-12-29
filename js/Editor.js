class Editor
{
	console = false;
	testStrategy = false;
	editsCount=0;
	enabled = false;
	strategies = [];
	strategySelection = false;
	defaultStrategy = false;
	defaultName = 'newStrategy';
	lastMessage = '';
	lastMessagePlaceholder = false;
	lastMessageCount = 0;
	
	//todo: there's a lot going on in here too...
	
	constructor()
	{
		this.Container  = document.createElement("div");
		this.Container.className = "editorContainer";
		this.startY = 0;
		this.startHeight = 0;
		
		this.resizer = document.createElement('div');
		this.resizer.className = 'resizer';
		this.resizer.editor = this;
		document.documentElement.editor = this;
		this.Container.appendChild(this.resizer);
		this.resizer.resizeMove = function(e)
		{
			this.editor.Container.style.height = (this.editor.Container.startHeight + this.editor.Container.startY - e.clientY) + 'px';
		};
		this.resizer.resizeStop = function(e)
		{
			document.documentElement.removeEventListener('mousemove', this.editor.resizer.resizeMove, false);
			document.documentElement.removeEventListener('mouseup', this.editor.resizer.resizeStop, false);
		};
		this.resizer.resizeStart = function(e)
		{
			this.editor.Container.startY = e.clientY;
			this.editor.Container.startHeight = parseInt(document.defaultView.getComputedStyle(this.editor.Container).height, 10);
			document.documentElement.addEventListener('mousemove', this.resizeMove, false);
			document.documentElement.addEventListener('mouseup', this.resizeStop, false);
		};
		this.resizer.addEventListener('mousedown', this.resizer.resizeStart, false);
		
		document.body.appendChild(this.Container);
		this.editor = new CodeArea('editor');
		this.Container.appendChild(this.editor.element);

		this.console = document.createElement("div");
		this.console.className = "console";
		this.Container.appendChild(this.console);
		
		let toolbar = document.createElement('div');
		toolbar.className = 'editorToolbar';
		this.Container.appendChild(toolbar);
		
		this.strategySelection = document.createElement("select");
		this.strategySelection.editor = this;
		this.strategySelection.onchange = function() { this.editor.menuSelectionChange(); };
		toolbar.appendChild(this.strategySelection);
		this.refreshStrategySelection();
		
		this.strategyNameInput = document.createElement("input");
		this.strategyNameInput.type = 'text';
		this.strategyNameInput.value = this.defaultName;
		this.strategyNameInput.onkeypress = function(event){
			var ew = event.which;
			if(48 <= ew && ew <= 57)
				return true;
			if(65 <= ew && ew <= 90)
				return true;
			if(97 <= ew && ew <= 122)
				return true;
			return false;
		};
		toolbar.appendChild(this.strategyNameInput);
		
		let testBtn = document.createElement("button");
		testBtn.className = 'testBtn';
		testBtn.title = 'Run';
		testBtn.textContent = 'Run';
		testBtn.editor = this;
		testBtn.onclick = function() { this.editor.runStrategyTest(); };
		toolbar.appendChild(testBtn);
		
		let saveBtn = document.createElement("button");
		saveBtn.className = 'saveBtn';
		saveBtn.title = 'Export';
		saveBtn.textContent = 'export';
		saveBtn.editor = this;
		saveBtn.onclick = function() { this.editor.save(); };
		toolbar.appendChild(saveBtn);
		
		let closeBtn = document.createElement("button");
		closeBtn.className = 'closeBtn';
		closeBtn.title = 'Close';
		closeBtn.textContent = 'Close';
		closeBtn.editor = this;
		closeBtn.onclick = function() { this.editor.hide(); };
		toolbar.appendChild(closeBtn);
	}
	
	menuSelectionChange()
	{
		var code = false;
		
		if (this.strategySelection.value==-1)
		{
			CodeCollision.BrowseLocalFiles();
			return;
		}
		else
		{
			for(let i=0;i<CodeCollision.Strategies.length;i++)
			{
				if (CodeCollision.Strategies[i].name.toLowerCase() == this.strategySelection.value.toLowerCase())
				{
					this.output('Loading '+ this.strategySelection.value + '...');
					code = (new CodeCollision.Strategies[i]()).execute.toString();
					this.strategyNameInput.value = 'new'+CodeCollision.Strategies[i].name;
					break;
				}
			}
		}
		
		if (!code)
		{
			code = '';
			code += "/* Build your own strategy below. When you're done,\r\n";
			code += " * export the strategy so you can save the strategy\r\n";
			code += " * this is what you'll use to compete.*/\r\n\r\n";
			code += (new this.defaultStrategy()).execute.toString();
			this.strategyNameInput.value = this.defaultName;
		}
		
		if (this.editor.getValue()==code)
		{
			return;
		}
		
		this.editor.setValue(code, -1);
		this.output('Ready');
		this.runStrategyTest();
	};
	
	refreshStrategySelection(chooseLast)
	{
		if (!this.defaultStrategy)
		{
			return;
		}
		
		this.strategySelection.textContent = '';
		
		let newItem = document.createElement("option");
		newItem.className = 'bold';
		newItem.id = this.testStrategy;
		newItem.innerText = 'New';
		newItem.value = this.testStrategy.label;
		newItem.selected = chooseLast?? true;
		this.strategySelection.appendChild(newItem);
		
		let loadItem = document.createElement("option");
		loadItem.className = 'bold';
		loadItem.id = -1;
		loadItem.innerText = 'Load';
		loadItem.value = -1;
		this.strategySelection.appendChild(loadItem);
		
		let group = document.createElement("optgroup");
		group.label = 'Strategies';
		let optionItem = false;
		for(let i=0;i<CodeCollision.Strategies.length;i++)
		{
			if (!(CodeCollision.Strategies[i].prototype instanceof CodeCollision.GameType.baseStrategy) || CodeCollision.Strategies[i].label.toLowerCase() == this.defaultName.toLowerCase())
			{
				continue;
			}
			
			var isEditingStrategy = false;
			for (let j=0;j<this.strategies.length;j++)
			{
				if (this.strategies[j].label.toLowerCase() == CodeCollision.Strategies[i].label.toLowerCase())
				{
					isEditingStrategy = true;
				}
			}
			if (isEditingStrategy)
			{
				continue;
			}
			
			optionItem = document.createElement("option");
			optionItem.id = CodeCollision.Strategies[i].label;
			optionItem.innerText = CodeCollision.Strategies[i].label;
			optionItem.value = CodeCollision.Strategies[i].label;
			group.appendChild(optionItem);
		}
		if (group.children.length>0)
		{
			this.strategySelection.appendChild(group);
			if (chooseLast && optionItem)
			{
				optionItem.selected = true;
			}
		}
		this.menuSelectionChange();
	}
	
	async save()
	{
		const handle = await window.showSaveFilePicker({
			suggestedName: this.strategyNameInput.value+'.js',
            types: [
                {
                    accept: {
                        'text/plain': ['.js'],
                    },
                },
            ],
        })
  
        const writable = await handle.createWritable();
  
        await writable.write(this.getCode());
          
        await writable.close();
	}
	
	output(s)
	{
		var msg = ''; var color = '#000000';
		if (typeof s === 'string' || s instanceof String)
		{
			msg = s;
		}
		else if (s instanceof Error)
		{
			color = '#CC0000';
			msg = s.message + (s.fileName?'('+s.fileName+':'+s.lineNumber+')' : '');
		}
		else
		{
			msg = s.toString();
		}
		
		
		if (msg=='') { return; }
		else if (this.lastMessage==msg)
		{
			this.lastMessageCount++;
			this.lastMessagePlaceholder.textContent = '\u00a0('+this.lastMessageCount+')';
			return;
		}
		
		this.lastMessageCount=1;
		let entry = document.createElement("p");
		entry.style = 'color:'+color;
		entry.textContent = '\u00a0>\u00a0'+msg;
		this.lastMessagePlaceholder = document.createElement("span");
		entry.appendChild(this.lastMessagePlaceholder);
		this.console.appendChild(entry);
		
		if (this.console.children.length>500)
		{
			this.console.children[0].remove();
		}
		
		this.console.scrollTop = this.console.scrollHeight;
		this.lastMessage = msg;
	}
	
	show()
	{
		this.console.textContent = '';
		this.strategies = [];
		this.defaultStrategy = CodeCollision.GameTypes[CodeCollision.GameType.label].baseStrategy;
		this.defaultStrategy.label = this.defaultName;
		this.enabled = true;
		this.Container.style.display = 'block';
		this.refreshStrategySelection();
	}
	
	hide()
	{
		if (CodeCollision.Game)
		{
			CodeCollision.Game.stop();
		}
		this.enabled = false;
		this.defaultStrategy = false;
		this.Container.style.display = 'none';
		for(let i=0;i<this.strategies.length;i++)
		{
			CodeCollision.Unregister(this.strategies[i]);
		}
		CodeCollision.PresentGameOptions();
		this.editor.setValue('', -1);
	}
	
	getCode(label)
	{
		var strategyCode = 'class '+(label?? this.strategyNameInput.value)+' extends '+CodeCollision.GameTypes[CodeCollision.GameType.label].baseStrategy.name+' {\r\n';
		strategyCode += 'static strategy = CodeCollision.Register(this); //REQUIRED\r\n\r\n';
		strategyCode += this.editor.getValue() + '\r\n}';
		return strategyCode;
	}
	
	runStrategyTest()
	{
		let label = this.strategyNameInput.value;
		this.output("Compiling "+label+"...");
		
		this.testStrategy = false;
	
		this.editsCount++;	
		var strategyType = this.strategyNameInput.value+this.editsCount;
		var strategyCode = this.getCode(strategyType);
		
		const verdict = StrategyRules.check(strategyCode, CodeCollision.Strategies.map(function(type) { return type.name; }));
		if (!verdict.ok)
		{
			this.output(new Error(verdict.error));
			return;
		}
		
		let compileError = false;
		const captureCompileError = (event) => {
			// getCode() adds three lines above the editor contents.
			compileError = event.message + ' (line ' + (event.lineno - 3) + ')';
			event.preventDefault();
		};
		
		try {
			var script = document.createElement("script");
			script.textContent = strategyCode;
			window.addEventListener('error', captureCompileError);
			document.body.appendChild(script);
			window.removeEventListener('error', captureCompileError);
			
			if (compileError)
			{
				this.output(new Error(compileError));
				return;
			}
			
			for(let i=0;i<CodeCollision.Strategies.length;i++)
			{
				if (CodeCollision.Strategies[i].name.toLowerCase() == strategyType.toLowerCase())
				{
					CodeCollision.Strategies[i].label = label;
					this.testStrategy = CodeCollision.Strategies[i];
					this.strategies.push(this.testStrategy);
					break;
				}
			}

			if (this.testStrategy)
			{
				this.output("Running "+label+"...");
				CodeCollision.StartMatch(this.testStrategy, this.testStrategy);
			} else {
				this.output('Error');
			}
		}
		catch(e)
		{
			this.output(e);
		}
	}	
}