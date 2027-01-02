// Static rules for competitor strategy files. A strategy is one class that reads its
// observation and returns { angle, power }. These rules are a guardrail against accidents
// and casual cheating, not a security sandbox: only run files from people you trust.
(function(root) {
	var BASES = [
		"SoccerStrategy", "SoccerSMLStrategy", "CaptureTheFlagStrategy",
		"FloorIsLavaStrategy", "SumoStrategy", "RollerDerbyStrategy", "KingOfTheHillStrategy",
		"CrokinoleStrategy", "LaserTagStrategy", "VolleyballStrategy"
	];

	// Never allowed anywhere, including as property names.
	var BANNED_NAMES = [
		"constructor", "__proto__", "prototype", "__defineGetter__", "__defineSetter__",
		"__lookupGetter__", "__lookupSetter__", "defineProperty", "defineProperties",
		"setPrototypeOf", "getPrototypeOf", "getOwnPropertyDescriptor", "eval", "Function",
		"innerHTML", "outerHTML", "insertAdjacentHTML"
	];

	// Browser, network, storage, timing and engine names that a strategy may not reach for.
	var BANNED_GLOBALS = [
		"window", "self", "globalThis", "document", "parent", "top", "frames", "opener",
		"location", "history", "navigator", "localStorage", "sessionStorage", "indexedDB",
		"caches", "cookieStore", "fetch", "XMLHttpRequest", "WebSocket", "EventSource",
		"WebTransport", "RTCPeerConnection", "Worker", "SharedWorker", "BroadcastChannel",
		"importScripts", "import", "require", "Image", "Audio", "alert", "confirm", "prompt",
		"postMessage", "addEventListener", "dispatchEvent", "setTimeout",
		"setInterval", "setImmediate", "requestAnimationFrame", "requestIdleCallback",
		"queueMicrotask", "Promise", "Reflect", "Proxy", "Atomics", "SharedArrayBuffer",
		"performance", "with", "debugger", "export",
		"Game", "Timer", "Player", "Team", "Field", "GameObject", "Editor", "StrategyRules",
		"SoccerGame", "SoccerRealTimeGame", "SoccerSMLGame", "SoccerChessGame", "CaptureTheFlagGame",
		"FloorIsLavaGame", "SumoGame", "SumoRealTimeGame", "RollerDerbyGame", "RollerDerbyRealTimeGame", "SoccerPlayer", "SoccerSMLPlayer",
		"SoccerChessPlayer", "CaptureTheFlagPlayer", "FloorIsLavaPlayer", "SumoPlayer",
		"RollerDerbyPlayer", "SoccerTeam", "CaptureTheFlagTeam", "SoccerBall", "SoccerNet",
		"RollerDerbyField", "CaptureTheFlagFlag", "KingOfTheHillGame", "KingOfTheHillPlayer",
		"KingOfTheHillCrown", "CrokinoleGame", "CrokinolePlayer", "GameInfo", "GameFilters",
		"VolleyballGame", "VolleyballPlayer", "LaserTagRealTimeGame"
	];

	var BUILT_INS = ["Math", "Number", "String", "Array", "Object", "JSON", "Boolean", "Date"].concat(BASES);

	// A "/" after one of these words starts a regular expression, not a division.
	var BEFORE_EXPRESSION = [
		"return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw",
		"case", "do", "else", "yield", "await"
	];

	var PUNCTUATORS = [
		">>>=", "...", "===", "!==", ">>>", "<<=", ">>=", "**=", "&&=", "||=", "??=",
		"=>", "==", "!=", "<=", ">=", "&&", "||", "??", "?.", "++", "--", "+=", "-=",
		"*=", "/=", "%=", "<<", ">>", "&=", "|=", "^=", "**"
	];

	function fail(message, line)
	{
		var error = new Error(message);
		error.line = line;
		throw error;
	}

	function tokenize(source)
	{
		var tokens = [];
		var parens = [];
		var i = 0;
		var line = 1;
		var regexAllowed = true;

		function push(type, value)
		{
			tokens.push({ type: type, value: value, line: line });
		}

		while (i < source.length)
		{
			var c = source[i];
			if (c === "\n" || c === "\u2028" || c === "\u2029" || (c === "\r" && source[i + 1] !== "\n"))
			{
				line++;
				i++;
				continue;
			}
			if (/\s/.test(c)) { i++; continue; }
			if (source.startsWith("<!--", i) || source.startsWith("-->", i))
			{
				fail("HTML-style comment markers are not allowed", line);
			}
			if (source.startsWith("//", i))
			{
				while (i < source.length && !/[\n\r\u2028\u2029]/.test(source[i])) { i++; }
				continue;
			}
			if (source.startsWith("/*", i))
			{
				var end = source.indexOf("*/", i + 2);
				if (end === -1) { fail("Unterminated comment", line); }
				line += (source.slice(i, end).match(/\r\n|[\n\r\u2028\u2029]/g) || []).length;
				i = end + 2;
				continue;
			}
			if (c === "\"" || c === "'")
			{
				var j = i + 1;
				while (j < source.length && source[j] !== c)
				{
					if (source[j] === "\n" || source[j] === "\r") { fail("Unterminated string", line); }
					if (source[j] === "\\") { j++; }
					j++;
				}
				if (j >= source.length) { fail("Unterminated string", line); }
				push("string", source.slice(i + 1, j));
				i = j + 1;
				regexAllowed = false;
				continue;
			}
			if (c === "`") { fail("Template literals are not allowed; use \"+\" to join strings", line); }
			if (c === "\\") { fail("Backslash escapes are only allowed inside strings", line); }

			var number = /^(?:0[xXbBoO][0-9a-fA-F_]+|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d+)(?:[eE][+-]?\d+)?)n?/.exec(source.slice(i, i + 80));
			if (number)
			{
				push("number", number[0]);
				i += number[0].length;
				regexAllowed = false;
				continue;
			}
			var word = /^[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*/u.exec(source.slice(i, i + 200));
			if (word)
			{
				var previous = tokens[tokens.length - 1];
				var isProperty = previous && (previous.value === "." || previous.value === "?.");
				push("name", word[0]);
				i += word[0].length;
				regexAllowed = !isProperty && BEFORE_EXPRESSION.indexOf(word[0]) !== -1;
				continue;
			}
			if (c === "/" && regexAllowed) { fail("Regular expression literals are not allowed", line); }

			var punctuator = PUNCTUATORS.find(function(candidate) { return source.startsWith(candidate, i); }) || c;
			var wasRegexAllowed = regexAllowed;
			regexAllowed = true;
			if (punctuator === "(")
			{
				var last = tokens[tokens.length - 1];
				var before = tokens[tokens.length - 2];
				parens.push(!!last && ["if", "while", "for"].indexOf(last.value) !== -1 && !(before && before.value === "."));
			}
			else if (punctuator === ")") { regexAllowed = parens.pop() === true; }
			else if (punctuator === "]") { regexAllowed = false; }
			else if (punctuator === "++" || punctuator === "--") { regexAllowed = wasRegexAllowed; }
			push("punctuator", punctuator);
			i += punctuator.length;
		}
		return tokens;
	}

	function checkClass(tokens, extraBases)
	{
		var allowedBases = BASES.concat(extraBases);
		function value(index) { return tokens[index] ? tokens[index].value : undefined; }
		function lineOf(index) { return (tokens[index] || tokens[tokens.length - 1] || { line: 1 }).line; }

		if (value(0) !== "class" || !/^[A-Za-z][A-Za-z0-9_]*$/.test(value(1) || "") || value(2) !== "extends" || value(4) !== "{")
		{
			fail("A strategy file must be exactly: class YourName extends <Game>Strategy { ... }", lineOf(0));
		}
		var name = value(1);
		var base = value(3);
		if (allowedBases.indexOf(base) === -1) { fail("Unknown strategy base class: " + base, lineOf(3)); }
		if (BANNED_GLOBALS.indexOf(name) !== -1 || BUILT_INS.indexOf(name) !== -1 || name === "Strategy" || name === "CodeCollision")
		{
			fail("Reserved class name: " + name, lineOf(1));
		}

		var depth = 0;
		for (var index = 4; index < tokens.length; index++)
		{
			if (value(index) === "{") { depth++; }
			else if (value(index) === "}")
			{
				depth--;
				if (depth === 0) { break; }
			}
		}
		if (depth !== 0) { fail("Unbalanced braces", lineOf(tokens.length - 1)); }
		var rest = index + 1;
		while (value(rest) === ";") { rest++; }
		if (rest < tokens.length) { fail("Only one class is allowed; no code outside it", lineOf(rest)); }
		return name;
	}

	function checkTokens(tokens)
	{
		var registrations = 0;
		var brackets = [];
		tokens.forEach(function(token, index) {
			var previous = tokens[index - 1];
			var next = tokens[index + 1];
			var isProperty = previous && (previous.value === "." || previous.value === "?.");

			if (token.value === "[")
			{
				brackets.push(!!previous && (previous.type === "name" || previous.value === "]" || previous.value === ")" || previous.value === "?."));
			}
			else if (token.value === "]") { brackets.pop(); }

			if (token.type === "string")
			{
				if (brackets[brackets.length - 1]) { fail("Do not access properties through strings", token.line); }
				if (next && next.value === "(" && previous && (previous.value === "{" || previous.value === "}" || previous.value === ","))
				{
					fail("Quoted method names are not allowed", token.line);
				}
				return;
			}
			if (token.type !== "name") { return; }

			if (BANNED_NAMES.indexOf(token.value) !== -1) { fail("\"" + token.value + "\" is not allowed in a strategy", token.line); }
			if (!isProperty && (BANNED_GLOBALS.indexOf(token.value) !== -1 ||
				((token.value === "open" || token.value === "close") && next && next.value === "(")))
			{
				fail("Strategies may not use \"" + token.value + "\"", token.line);
			}
			if (token.value === "static")
			{
				var expected = ["static", "strategy", "=", "CodeCollision", ".", "Register", "(", "this", ")"];
				var matches = expected.every(function(part, offset) {
					return tokens[index + offset] && tokens[index + offset].value === part;
				});
				if (!matches) { fail("The only static member allowed is: static strategy = CodeCollision.Register(this);", token.line); }
				registrations++;
			}
			if (token.value === "CodeCollision" && !(tokens[index - 3] && tokens[index - 3].value === "static"))
			{
				fail("CodeCollision may only be used to register the strategy", token.line);
			}
			if (BUILT_INS.indexOf(token.value) !== -1 && !isProperty)
			{
				// Built-ins are shared by every strategy and the engine, so they are read-only.
				var cursor = index + 1;
				while (tokens[cursor] && (tokens[cursor].value === "." || tokens[cursor].value === "?."))
				{
					cursor += 2;
				}
				var after = tokens[cursor] ? tokens[cursor].value : "";
				var mutates = /^(?:=|\+=|-=|\*=|\/=|%=|\*\*=|<<=|>>=|>>>=|&=|\|=|\^=|&&=|\|\|=|\?\?=|\+\+|--)$/.test(after) ||
					(previous && /^(?:\+\+|--|delete)$/.test(previous.value));
				var isDeclaredBase = previous && previous.value === "extends";
				if (mutates && !isDeclaredBase) { fail("Strategies may not modify " + token.value, token.line); }
				var isConversion = ["Number", "String", "Boolean"].indexOf(token.value) !== -1;
				if (!isDeclaredBase && !isConversion && !(next && (next.value === "." || next.value === "(")) &&
					!(previous && previous.value === "instanceof"))
				{
					fail("Use " + token.value + " directly; it may not be stored or passed around", token.line);
				}
				if (token.value === "Object" && next && next.value === "." && ["assign", "freeze", "seal", "preventExtensions"].indexOf(tokens[index + 2] && tokens[index + 2].value) !== -1)
				{
					fail("Object." + tokens[index + 2].value + " is not allowed", token.line);
				}
			}
		});
		if (registrations !== 1)
		{
			fail("A strategy must register exactly once: static strategy = CodeCollision.Register(this);", 1);
		}
	}

	root.StrategyRules = {
		// Returns { ok, name, error }. extraBases allows extending an already loaded strategy.
		check: function(source, extraBases)
		{
			try
			{
				var tokens = tokenize(String(source).replace(/^\uFEFF/, ""));
				var name = checkClass(tokens, extraBases || []);
				checkTokens(tokens);
				return { ok: true, name: name, error: "" };
			}
			catch (error)
			{
				return { ok: false, name: "", error: error.message + (error.line ? " (line " + error.line + ")" : "") };
			}
		}
	};
})(this);
