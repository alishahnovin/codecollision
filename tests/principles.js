// Project principles, checked against every tracked file. Run through tools/check.sh,
// which generates file-manifest.js and allows this page to read local files.
var testResults = [];
var pendingTests = [];

(function() {
	function assert(condition, message)
	{
		if (!condition) { throw new Error(message || "Expected condition to be true"); }
	}

	function test(name, body)
	{
		try
		{
			body();
			testResults.push({ name: name, passed: true });
		}
		catch (error)
		{
			testResults.push({ name: name, passed: false, error: error.message });
		}
	}

	function read(path)
	{
		var request = new XMLHttpRequest();
		request.open("GET", "../" + path, false);
		request.overrideMimeType("text/plain; charset=utf-8");
		request.send();
		return request.responseText;
	}

	// Files that make up the game itself (not tests, tooling or documentation).
	var shipped = FILE_MANIFEST.filter(function(path) {
		return /\.(html|js|css)$/.test(path) && !/^(tests|tools|\.github)\//.test(path);
	});
	var scripts = shipped.filter(function(path) { return /\.js$/.test(path); });

	function findAll(paths, pattern)
	{
		var found = [];
		paths.forEach(function(path) {
			var source = read(path);
			if (path === "js/StrategyRules.js")
			{
				// The ban lists name what they forbid. Only arrays of plain names are skipped.
				source = source.replace(/var BANNED_(NAMES|GLOBALS) = \[(\s*"[A-Za-z_]+",?)*\s*\];/g, function(list) {
					return list.replace(/[^\n]/g, "");
				});
			}
			source.split("\n").forEach(function(line, index) {
				if (pattern.test(line)) { found.push(path + ":" + (index + 1) + " " + line.trim().slice(0, 120)); }
			});
		});
		return found;
	}

	function none(found)
	{
		assert(found.length === 0, "Violations:\n" + found.join("\n"));
	}

	test("The manifest lists the game, its strategies and its tests", function() {
		["codecollision.html", "js/CodeCollision.js", "js/StrategyRules.js", "tests/index.html"].forEach(function(path) {
			assert(FILE_MANIFEST.indexOf(path) !== -1, path);
			assert(read(path).length > 0, "Unreadable: " + path);
		});
	});

	test("Runs locally: no remote scripts, styles, fonts, images or requests", function() {
		var pages = shipped.filter(function(path) { return /\.html$/.test(path); });
		pages.forEach(function(path) {
			var doc = new DOMParser().parseFromString(read(path), "text/html");
			doc.querySelectorAll("[src], link[href], form[action], [srcset], meta[http-equiv=refresh]").forEach(function(element) {
				var value = element.getAttribute("src") || element.getAttribute("href") ||
					element.getAttribute("action") || element.getAttribute("srcset") || element.getAttribute("content");
				assert(!/(^|[\s=])(https?:)?\/\/|^wss?:/i.test(value), path + " loads " + value);
			});
		});
		none(findAll(shipped, /url\(\s*["']?\s*(https?:)?\/\/|@import\s/i));
		none(findAll(scripts, /["'`](https?|wss?):\/\/|\bfetch\s*\(|new\s+(XMLHttpRequest|WebSocket|EventSource|Image\(\)\.src)|sendBeacon|importScripts|\bimport\s*\(|^\s*import\s/));
	});

	test("No external packages, package managers, build tools or vendored libraries", function() {
		none(FILE_MANIFEST.filter(function(path) {
			return /(^|\/)(package(-lock)?\.json|yarn\.lock|pnpm-lock\.yaml|bower\.json|requirements\.txt|go\.mod|Gemfile|composer\.json|\.gitmodules)$/.test(path) ||
				/(^|\/)(node_modules|bower_components|vendor|lib)\//.test(path) || /\.(min\.js|wasm|jar|dll|exe)$/.test(path);
		}));
	});

	test("Handles XSS: the platform never turns text into HTML or code", function() {
		none(findAll(scripts, /\.(inner|outer)HTML\b|insertAdjacentHTML\s*\(|document\.write|\beval\s*\(|new\s+Function\b|createContextualFragment|\bset(Timeout|Interval)\s*\(\s*["'`]/));
	});

	test("Every game page has a Content-Security-Policy that blocks remote content", function() {
		var pages = FILE_MANIFEST.filter(function(path) { return /^[^\/]+\.html$/.test(path); });
		assert(pages.length > 0);
		pages.forEach(function(path) {
			var meta = new DOMParser().parseFromString(read(path), "text/html")
				.querySelector("meta[http-equiv='Content-Security-Policy']");
			assert(meta, path + " has no Content-Security-Policy");
			var policy = meta.getAttribute("content");
			assert(/default-src 'self' file: 'unsafe-inline';/.test(policy), path);
			assert(/connect-src 'none'/.test(policy), path);
			assert(!/https?:|\*|unsafe-eval/.test(policy), path + " policy is too permissive");
		});
	});

	test("Every strategy file follows the strategy rules", function() {
		var strategies = FILE_MANIFEST.filter(function(path) { return /^strategies\//.test(path) && !/\/README\.md$|^strategies\/README\.md$/.test(path); });
		assert(strategies.length > 0);
		none(strategies.map(function(path) {
			if (!/^strategies\/[A-Za-z]+\/[A-Za-z0-9_-]+\.js$/.test(path)) { return path + ": strategies must be strategies/<Game>/<Name>.js"; }
			var verdict = StrategyRules.check(read(path));
			return verdict.ok ? "" : path + ": " + verdict.error;
		}).filter(Boolean));
	});

	test("Every test file is part of the test suite", function() {
		var suite = read("tests/index.html") + read("tests/principles.html");
		none(FILE_MANIFEST.filter(function(path) {
			return /^tests\/[^\/]+\.js$/.test(path) && suite.indexOf("src=\"" + path.slice(6) + "\"") === -1;
		}));
	});
})();
