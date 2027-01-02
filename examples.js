/**************************************************************************************************************
 * The example queries of index.html. Every tab is a list of buttons, every button loads one query.
 *
 *
 * HOW TO ADD AN EXAMPLE
 * ---------------------
 * Go to the tab in this file (search for "TAB:"), and add this where the button should appear:
 *
 *     addExample("Text of the Button", `
 *     | source random records=100
 *     | keep FIRSTNAME, VALUE
 *     `);
 *
 * The text of the button must be unique in its tab. The empty lines around the query are removed.
 * Write a backtick in a query as \` because it would end the query, and a backslash as \\.
 *
 *
 * HOW TO ADD A TAB
 * ----------------
 * Add this before the examples of the tab. All examples below belong to it, until the next addTab().
 *
 *     addTab({
 *         id: "my-tab",
 *         name: "My Tab",
 *         text: "This text is shown above the buttons."
 *     });
 *
 *
 * WHAT IS IN THIS FILE
 * --------------------
 *   1. Functions:      addTab(), addExample() and addExampleWithData()
 *   2. Example Data:   the text for the field of the tab "Your Data"
 *   3. Shared Parts:   parts of queries that are used by more than one example
 *   4. Tabs:           all tabs with their examples, in the order of the page
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
/*##################################################################################################
 # 1. FUNCTIONS
 #################################################################################################*/

/** All tabs with their examples. This is what index.html uses to create the page. */
const EXAMPLE_TABS = [];

/** Adds a tab. The id is used for the ids of the HTML elements. */
function addTab({ id, name, text }) {
	EXAMPLE_TABS.push({ id, name, text, examples: [] });
}

/** Adds an example to the last tab. */
function addExample(name, query) {
	const tab = EXAMPLE_TABS[EXAMPLE_TABS.length - 1];
	tab.examples.push({ name, query: query.trim() });
}

/** Adds an example to the last tab. A click also writes the data into the field of the tab "Your Data". */
function addExampleWithData(name, data, query) {
	const tab = EXAMPLE_TABS[EXAMPLE_TABS.length - 1];
	tab.examples.push({ name, data, query: query.trim() });
}


/*##################################################################################################
 # 2. EXAMPLE DATA
 # Text for the field of the tab "Your Data".
 #################################################################################################*/

const DATA_CSV = `PRODUCT,CATEGORY,PRICE,SOLD,DATE
Tiramisu,Dessert,6.50,120,2026-01-05
Panna Cotta,Dessert,5.80,64,2026-01-05
Espresso,Drink,3.20,310,2026-01-06
Cappuccino,Drink,4.10,205,2026-01-06
Lasagna,Main Course,14.90,88,2026-01-07
"Pizza, Margherita",Main Course,12.50,142,2026-01-07
Minestrone,Starter,7.40,39,2026-01-08
Bruschetta,Starter,6.90,71,2026-01-08`;


const DATA_CSV_SEMICOLONS = `NAME;CITY;POINTS
Juno;Zurich;29
Pan;Bern;68
Venus;Geneva;46`;


const DATA_JSON = `[
	  { "server": "alpha", "status": "online",  "cpu": { "user": 12, "system": 5 },  "disks": ["C", "D"] }
	, { "server": "beta",  "status": "online",  "cpu": { "user": 71, "system": 9 },  "disks": ["C"] }
	, { "server": "gamma", "status": "offline", "cpu": { "user": 0,  "system": 0 },  "disks": ["C", "E"] }
	, { "server": "delta", "status": "online",  "cpu": { "user": 48, "system": 14 }, "disks": ["C", "D", "E"] }
]`;


const DATA_XML = `<?xml version="1.0" encoding="UTF-8"?>
<people>
	<person id="1">
		<firstname>Aurora</firstname>
		<lastname>Testonia</lastname>
		<country>Ireland</country>
	</person>
	<person id="2">
		<firstname>Hera</firstname>
		<lastname>Olympia</lastname>
		<country>Greece</country>
	</person>
	<person id="3">
		<firstname>Luna</firstname>
		<lastname>Moonlight</lastname>
		<country>Italy</country>
	</person>
</people>`;


const DATA_TEXT = `2026-01-05 08:00:12 INFO  Server started
2026-01-05 08:03:47 INFO  User Aurora logged in
2026-01-05 08:15:02 WARN  Slow query: 2300 ms
2026-01-05 08:15:09 ERROR Connection to database lost
2026-01-05 08:15:14 INFO  Connection to database restored
2026-01-05 08:42:30 WARN  Slow query: 1800 ms
2026-01-05 09:01:55 INFO  User Hera logged in`;



/*##################################################################################################
 # 3. SHARED PARTS
 # Parts of queries, inserted with ${NAME}.
 #################################################################################################*/

/** Colors a record depending on its VALUE: green is low, red is high. */
const RECORD_COLORS = `| formatrecord
	[(VALUE >= 80), "cfw-red"]
	[(VALUE >= 60), "cfw-orange"]
	[(VALUE >= 40), "cfw-yellow"]
	[(VALUE >= 20), "cfw-limegreen"]
	[true, "cfw-green"]`;


/** Two lists of prices that can be compared. */
const PRICES_OLD = `| record
	[PRODUCT, PRICE, STOCK, SUPPLIER, AVAILABLE]
	["Apple",  1.20, 300, "Fruit Inc.", true]
	["Banana", 0.90, 120, "Fruit Inc.", true]
	["Cherry", 5.50,  80, "Berry Ltd.", true]
	["Date",   7.00,  45, "Desert Co.", false]`;


const PRICES_NEW = `| record
	[PRODUCT, PRICE, STOCK, SUPPLIER, AVAILABLE]
	["Apple",  1.35, 260, "Fruit Inc.", true]
	["Banana", 0.90, 180, "Fruit Inc.", true]
	["Cherry", 4.95,   0, "Orchard Ltd.", false]
	["Elderberry", 6.10, 60, "Berry Ltd.", true]`;



/*##################################################################################################
 # 4. TABS
 #################################################################################################*/


/*##################################################################################################
 # TAB: Your Data
 #################################################################################################*/
addTab({
	id: "your-data",
	name: "Your Data",
	text: 'Paste your own JSON, CSV, XML or any other text, or open a file. The source "direct" reads it. The data stays in your browser, it is not sent anywhere.'
});


addExampleWithData("CSV", DATA_CSV, `
# Reads the data from the field above
| source direct
| set REVENUE = round(PRICE * SOLD, 2)
| sort REVENUE reverse=true
| formatfield
	PRICE = ['postfix', " $"]
	REVENUE = [
		  ['threshold', 0, 300, 600, 900, 1200, "bg"]
		, ['postfix', " $"]
	]
`);


addExampleWithData("JSON", DATA_JSON, `
# Values in objects are read with a dot
| source direct
| set TOTAL = cpu.user + cpu.system
| filter status == "online"
| sort TOTAL reverse=true
| formatfield
	TOTAL = [
		  ['threshold', 0, 20, 40, 60, 80, "bg"]
		, ['postfix', " %"]
	]
`);


addExampleWithData("XML", DATA_XML, `
# Creates one record for every person
| source direct as=xmltree
| unbox children replace=true # the list of people
| unbox children replace=true # the people
| set
	ID = attributes.id
	FIRSTNAME = children.[0].text
	LASTNAME = children.[1].text
	COUNTRY = children.[2].text
| keep ID, FIRSTNAME, LASTNAME, COUNTRY
`);


addExampleWithData("Text", DATA_TEXT, `
# Creates one record for every line, and extracts the values
| source direct as=lines
| set
	TIME = substring(line, 0, 19)
	LEVEL = extract(line, ".*(INFO|WARN|ERROR).*")
	MESSAGE = trim( substring(line, 26) )
| keep TIME, LEVEL, MESSAGE
| formatrecord
	[(LEVEL == "ERROR"), "cfw-red"]
	[(LEVEL == "WARN"), "cfw-yellow"]
`);


addExampleWithData("CSV with Semicolons", DATA_CSV_SEMICOLONS, `
# Other separators than a comma have to be defined
| source direct
	as = csv
	csvSeparator = ";"
| sort POINTS reverse=true
`);


addExampleWithData("Chart", DATA_CSV, `
| source direct
| set REVENUE = round(PRICE * SOLD, 2)
| chart
	type = bar
	by = CATEGORY
	x = PRODUCT
	xtype = category
	y = REVENUE
	height = "350px"
`);


addExampleWithData("Statistics", DATA_CSV, `
| source direct
| stats
	by = CATEGORY
	PRODUCTS = count()
	SOLD = sum(SOLD)
	AVG_PRICE = avg(PRICE)
| set AVG_PRICE = round(AVG_PRICE, 2)
| sort SOLD reverse=true
`);



/*##################################################################################################
 # TAB: Display
 #################################################################################################*/
addTab({
	id: "display",
	name: "Display",
	text: 'The command "display" defines how the records are shown, "displayfields" does the same for values that contain records.'
});


addExample("Table", `
| source random records=100
| keep FIRSTNAME, LASTNAME, LOCATION, VALUE, LIKES_TIRAMISU
| filter VALUE >= 40
| sort VALUE reverse=true
| formatfield
	VALUE = ['threshold', 0, 50, 70, 80, 90, "bg"]
	LIKES_TIRAMISU = ['boolean']
| display as=table
	menu=true
`);


addExample("Sticky Header", `
| source random records=200
| display
	as = table
	sticky = true # the header stays visible while scrolling
`);


addExample("Sort Options", `
# Adds a selection to the menu
| source random records=200
| display
	sortoptions = {
		  "Firstname": [ [FIRSTNAME], ['asc'] ]
		, "Highest Value": [ [VALUE], ['desc'] ]
		, "Location and Lastname": [ [LOCATION, LASTNAME], ['asc', 'asc'] ]
	}
`);


addExample("Visible Fields", `
# The other fields are still part of the data
| source random records=20
| display
	as = table
	visiblefields = [FIRSTNAME, LASTNAME, LOCATION, VALUE]
`);


addExample("Panels", `
| source random records=8
${RECORD_COLORS}
| display as=panels
	titlefields=[INDEX, FIRSTNAME, LASTNAME]
	titleformat='{0}: {1} {2}'
	visiblefields=[LOCATION, URL, VALUE]
`);


addExample("Cards", `
| source random records=12
${RECORD_COLORS}
| display as=cards
	titlefields=[FIRSTNAME, LASTNAME]
	visiblefields=[LOCATION, VALUE, LIKES_TIRAMISU]
`);


addExample("Tiles", `
| source random records=60
| keep FIRSTNAME, LASTNAME, VALUE
${RECORD_COLORS}
| display as=tiles
	titlefields=[FIRSTNAME, LASTNAME]
	visiblefields=[VALUE]
`);


addExample("Properties", `
| source random records=3
| display as=properties
`);


addExample("Title", `
| source random records=5
${RECORD_COLORS}
| display as=title
	titlefields=[FIRSTNAME, LASTNAME, VALUE]
	titleformat='{0} {1}: {2}'
`);


addExample("Status Bar", `
# Shows how many records have which color
| source random records=100
${RECORD_COLORS}
| sort VALUE reverse=true
| display as=statusbar
	menu=false
`);


addExample("Status List", `
| source random records=15
${RECORD_COLORS}
| sort VALUE reverse=true
| display as=statuslist
	titlefields=[FIRSTNAME, LASTNAME]
	menu=false
`);


addExample("Status Tiles", `
| source random records=60
${RECORD_COLORS}
| sort VALUE reverse=true
| display as=statustiles
	menu=false
`);


addExample("Status Map", `
| source random records=500
${RECORD_COLORS}
| sort VALUE reverse=true
| display as=statusmap
	menu=false
`);


addExample("Tile and Bar", `
| source random records=80
${RECORD_COLORS}
| sort VALUE reverse=true
| display as=tileandbar
	menu=false
`);


addExample("CSV", `
| source random records=20
| keep FIRSTNAME, LASTNAME, VALUE
| display as=csv
`);


addExample("JSON", `
| source random records=5
| keep FIRSTNAME, LASTNAME, VALUE
| display as=json
`);


addExample("XML", `
| source random records=5
| keep FIRSTNAME, LASTNAME, VALUE
| display as=xml
`);


addExample("displayfields: Tile and Bar", `
# Every cell contains multiple records
| source random type=series records=100
| formatrecord
	[(COUNT < 20), "cfw-red"]
	[(COUNT < 40), "cfw-orange"]
	[(COUNT < 60), "cfw-yellow"]
	[(COUNT < 80), "cfw-limegreen"]
	[true, "cfw-green"]
| statsmatrix
	column = CLASS
	row = ITEM
	records = records() # creates an array with the records
| sort ITEM
| displayfields
	fields = fields(ITEM) # all fields except ITEM
	as = tileandbar
	height = "80px"
`);


addExample("displayfields: Status Map", `
| source random records=400
${RECORD_COLORS}
| sort VALUE reverse=true
| stats
	by = LIKES_TIRAMISU
	COUNT = count()
	PEOPLE = records()
| displayfields
	fields = PEOPLE
	as = statusmap
	height = "120px"
	width = "500px"
`);


addExample("displayfields: Table", `
| source random records=12
| keep LIKES_TIRAMISU, FIRSTNAME, LASTNAME, VALUE
| stats
	by = LIKES_TIRAMISU
	PEOPLE = records()
| displayfields
	fields = PEOPLE
	as = table
	visiblefields = [FIRSTNAME, LASTNAME, VALUE]
`);



/*##################################################################################################
 # TAB: Charts
 #################################################################################################*/
addTab({
	id: "charts",
	name: "Charts",
	text: 'The command "chart" shows the records as a chart, "chartfields" creates small charts in the cells of a table.'
});


addExample("Line", `
| source random type=series records=240
| chart
	type = line
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = COUNT
	height = "400px"
`);


addExample("Area", `
| source random type=series records=240
| chart
	type = area
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = COUNT
	height = "400px"
`);


addExample("Stacked Area", `
| source random type=series records=240
| chart
	type = area
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = COUNT
	stacked = true
	tension = 0.4 # 0 to 1, makes the lines smoother
	pointradius = 0
	height = "400px"
`);


addExample("Stepped Line", `
| source random type=series seriesCount=2 records=60
| chart
	type = steppedline
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = COUNT
	height = "400px"
`);


addExample("Scatter", `
| source random type=series records=300
| chart
	type = scatter
	by = CLASS
	x = PRICE
	xtype = linear
	y = TOTAL
	xlabel = "Price"
	ylabel = "Total"
	height = "400px"
`);


addExample("Bar", `
| source random records=500
| stats
	by = [LOCATION, LIKES_TIRAMISU]
	COUNT = count()
| nullto value="undecided" fields=LIKES_TIRAMISU
| sort LOCATION
| chart
	type = bar
	by = LIKES_TIRAMISU
	x = LOCATION
	xtype = category
	y = COUNT
	stacked = true
	height = "400px"
`);


addExample("Horizontal Bar", `
| source random type=batchjobs seriesCount=8
| stats
	by = SERVICE
	RESULTS = avg(RESULTS)
| sort RESULTS reverse=true
| chart
	type = bar
	x = RESULTS
	xtype = linear
	y = SERVICE
	ytype = category
	swapaxes = true
	height = "400px"
`);


addExample("Pie", `
| source random type=series seriesCount=6 records=60
| chart
	type = pie
	by = ITEM
	x = TIME
	y = COUNT
	aggregation = sum
	height = "400px"
`);


addExample("Doughnut", `
| source random type=series seriesCount=20 records=100
| stats
	by = ITEM
	COUNT = sum(COUNT)
| topN n=5 value=COUNT label=ITEM others=true
| chart
	type = doughnut
	by = ITEM
	y = COUNT
	height = "400px"
	legendpos = left
`);


addExample("Radar", `
| source random type=series seriesCount=6 records=60
| chart
	type = radar
	by = ITEM
	x = TIME
	y = COUNT
	aggregation = avg
	height = "400px"
`);


addExample("Polar", `
| source random type=series seriesCount=6 records=60
| chart
	type = polar
	by = ITEM
	x = TIME
	y = COUNT
	aggregation = avg
	height = "400px"
`);


addExample("Gantt", `
# NOTE: the command formatboxplot might be more sufficient for larger data sets.
| source random type=batchjobs seriesCount=1 records=10
| chart
	type = gantt
	by = [SERVICE, NAME]
	x = START # start time in epoch milliseconds
	y = END
	height = "400px"
`);


addExample("Multiple Values", `
| source random type=stats seriesCount=1 records=100
| chart
	type = line
	x = TIME
	y = [MIN, AVG, P90, MAX]
	tension = 0.4
	pointradius = 2
	height = "400px"
`);


addExample("Colors and Labels", `
| source random type=stats seriesCount=1 records=30
| chart
	type = area
	x = TIME
	y = [MIN, AVG, MAX]
	colors = ["#19e57f", "orange", "cfw-red"]
	xlabel = "Time"
	ylabel = "Response Time"
	legendpos = bottom
	pointlabels = true
	height = "400px"
`);


addExample("Thresholds", `
| source random type=series seriesCount=1 records=100
| chart
	type = area
	x = TIME
	y = PERCENT
	tension = 0.3
	height = "400px"
	thresholds = [
		  [0, 50, "cfw-green", "Good"] # minimum, maximum, color, label
		, [50, 70, "cfw-yellow", "Warn"]
		, [70, null, "cfw-red", "Bad"] # null is the end of the chart
	]
`);


addExample("Multiple Charts", `
| source random type=series seriesCount=6 records=300
| chart
	type = area
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = COUNT
	multichart = true
	multicharttitle = true
	multichartcolumns = 3
	height = "150px"
	showlegend = false
`);


addExample("Auto Interval", `
| source random records = 3000
| execute intervalpoints(200) # set max number of datapoints
| crates
	name=CRATE
	by=TIME
	type=time
	step=interval() # interval calculated based on selected timeframe and intervalpoints
	timeunit=intervalunit() # unit calculated based on selected timeframe and intervalpoints
| stats
	by=[CRATE, LIKES_TIRAMISU]
	SUM=SUM(VALUE)
| nullto value="undecided" fields=LIKES_TIRAMISU
| chart
	by=[LIKES_TIRAMISU]
	type=bar
	x=CRATE
	y=SUM
	multichart=true
`);


addExample("Zoom", `
# Select a part of the chart with the mouse
| source random type=stats seriesCount=1 records=200
| chart
	type = area
	x = TIME
	y = [MIN, AVG, MAX]
	zoom = true
	height = "400px"
`);


addExample("Details", `
# Shows the records below the chart
| source random type=series seriesCount=2 records=60
| remove TOTAL
| formatfield TIME = ['timestamp', "yyyy-MM-DD HH:mm:ss"]
| chart
	type = area
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = COUNT
	height = "600px"
	details = true
	detailsrenderer = table
	detailssize = 50
	detailsposition = bottom
`);


addExample("chartfields: Areas", `
# Every cell contains the records for a chart
| source random type=series records=600
| statsmatrix
	column = CLASS
	row = ITEM
	records = records() # creates an array with the records
| sort ITEM
| chartfields
	fields = fields(ITEM) # all fields except ITEM
	type = sparkarea
	by = WAREHOUSE
	x = TIME
	y = COUNT
	height = "50px"
	width = "200px"
`);


addExample("chartfields: Bars", `
| source random type=stats seriesCount=6 records=20
| stats
	by = STATISTIC
	AVG = avg(AVG)
	HISTORY = records()
| set AVG = round(AVG, 1)
| chartfields
	fields = HISTORY
	type = sparkbar
	x = TIME
	y = AVG
	height = "60px"
	width = "400px"
`);



/*##################################################################################################
 # TAB: Format
 #################################################################################################*/
addTab({
	id: "format",
	name: "Format",
	text: "Commands to change how values look, and to add links, buttons and box plots."
});


addExample("formatfield: Basics", `
| source random records=50
| keep TIME, FIRSTNAME, LASTNAME, LIKES_TIRAMISU, VALUE
| formatfield
	TIME = ['timestamp', "yyyy-MM-DD HH:mm:ss"]
	FIRSTNAME = uppercase
	LASTNAME = ['css', "font-weight", "bold"]
	LIKES_TIRAMISU = boolean
	VALUE = [
		  ['prefix', "Balance: "]
		, ['postfix', " $"]
		, ['align', "right"]
	]
`);


addExample("formatfield: Thresholds", `
| source random type=numbers records=50
| keep THOUSANDS, FLOAT, BIG_DECIMAL
| formatfield
	[THOUSANDS, FLOAT] = [
		  ['separators']
		, ['threshold', 0, 1000, 1000^2, 1000^3, 1000^4, "text"]
	]
	BIG_DECIMAL = ['threshold', 0, 200000, 400000, 600000, 800000, "bg"]
`);


addExample("formatfield: Conditions", `
| source random type=various records=50
| keep COLOR, FRUIT, STATUS
| formatfield
	STATUS = ['case',
		["Excellent", "OR", "Good"],
			"green",
		"Warning",
			"orange",
		["Danger", "OR", "Emergency"],
			[
				  ['css', "background-color", "darkred"]
				, ['css', "color", "white"]
				, ['uppercase']
				, ['postfix', " !!!"]
			]
	]
`);


addExample("formatfield: Lists", `
| source random type=arrays records=10
| keep ARRAY_NUMBERS, ARRAY_STRINGS, ARRAY_MIXED
| formatfield
	ARRAY_NUMBERS = ['list', "numbers"]
	ARRAY_STRINGS = ['list', "bullets"]
	ARRAY_MIXED = ['list', "none"]
`);


addExample("formatboxplot: Statistics", `
| source random type=series seriesCount=15 records=100
| stats
	by = [WAREHOUSE, ITEM]
	MIN = min(COUNT)
	P25 = perc(COUNT, 25)
	P50 = perc(COUNT, 50)
	P75 = perc(COUNT, 75)
	MAX = max(COUNT)
| sort P50 reverse=true
| formatboxplot
	field = "Boxes"
	relative = true
	min = "MIN"
	low = "P25"
	median = "P50"
	high = "P75"
	max = "MAX"
	width = "100%"
	height = "20px"
	color = case(
		  (P50 >= 60), "red"
		, (P50 >= 50), "orange"
		, true, "limegreen"
	)
`);


addExample("formatboxplot: Durations", `
# Looks like a gantt chart
| source random type=batchjobs seriesCount=5 records=5
| formatboxplot
	min = "QUEUED"
	low = "START"
	high = "END"
	max = "REPORTED"
	epoch = true
	color = randomColorGroup(SERVICE, 50, 100, 40, 80)
	width = "400px"
| remove RESULTS, ERRORS
| formatfield
	[QUEUED, START, END, REPORTED] = timestamp
	DURATION = duration
`);


addExample("formatboxplot: Bars", `
| source random records=30
| keep FIRSTNAME, LASTNAME, VALUE
| set VALUE = if(random() > 50, VALUE, VALUE * -1)
| formatboxplot
	min = if(VALUE <= 0, VALUE, 0)
	max = if(VALUE >= 0, VALUE, 0)
	width = "40vw"
	relative = true
	color = if(VALUE < 0, "red", "green")
`);


addExample("formatcss: By Value", `
# The style depends on the values of other fields
| source random records=50
| keep FIRSTNAME, LASTNAME, LOCATION, LIKES_TIRAMISU, VALUE
| formatcss
	fields = [FIRSTNAME, LOCATION]
	style = case(
		  (LIKES_TIRAMISU AND VALUE > 50)
			, "background-color: purple; color: yellow; padding: 5px;"
		, (LIKES_TIRAMISU == true)
			, "background-color: yellow; color: purple; padding: 5px;"
		, true
			, "color: gray; font-style: italic;"
	)
`);


addExample("formatcss: Color per Group", `
| source random type=series seriesCount=4 records=10
| formatcss
	fields = ITEM
	style = "background-color: "+randomColorGroup(ITEM, 50, 100, 30, 40)+"; color: white; padding: 4px;"
`);


addExample("formatlink: Basic", `
| source random records=20
| formatlink
	newtab = true # open the link in a new tab
	FIRSTNAME = URL # FIRSTNAME becomes a link, the address is the value of URL
| keep FIRSTNAME, LASTNAME, LOCATION
`);


addExample("formatlink: Custom Address", `
| source random records=20
| formatlink
	newtab = true
	style = if(LIKES_TIRAMISU, "color: limegreen;", "color: tomato;")
	LOCATION = "https://en.wikipedia.org/w/index.php?search="+encode(LOCATION)
| keep FIRSTNAME, LOCATION, LIKES_TIRAMISU
`);


addExample("formatquery: Basic", `
# The button executes another query
| source random records=20
| keep FIRSTNAME, LASTNAME, VALUE
| formatquery
	query = \`| source random records=1000 | filter FIRSTNAME == '\`+FIRSTNAME+\`' \`
`);


addExample("formatquery: Multiple Buttons", `
| source random records=20
| keep FIRSTNAME, LASTNAME
| formatquery
	field = "Details"
	label = "Show"
	title = "Everybody with the name "+FIRSTNAME
	query =
\`| source random records=1000
| filter FIRSTNAME == '\`+FIRSTNAME+\`'
| display as=properties\`
| formatquery
	field = "Chart"
	label = "Chart"
	title = "Statistics for "+FIRSTNAME
	query =
\`| source random type=stats records=100 seriesCount=1
| chart
	type = line
	x = TIME
	y = [MIN, AVG, MAX]
	height = "50vh"\`
`);



/*##################################################################################################
 # TAB: Sort and Filter
 #################################################################################################*/
addTab({
	id: "sort-filter",
	name: "Sort and Filter",
	text: "Commands to choose, sort and rename records and fields."
});


addExample("filter: Compare", `
# Multiple conditions are combined with AND
| source random records=1000
| filter
	FIRSTNAME == "Venus"
	VALUE >= 50
`);


addExample("filter: AND, OR, NOT", `
| source random records=1000
| filter
	(FIRSTNAME == "Luna" OR FIRSTNAME == "Hera")
	AND NOT (LIKES_TIRAMISU == false)
	AND VALUE > 20
`);


addExample("filter: Regex", `
# Names that end with "son" or "berg"
| source random records=500
| filter LASTNAME ~= ".*(son|berg)$"
| keep FIRSTNAME, LASTNAME
`);


addExample("filter: Functions", `
| source random records=500
| filter
	contains(LOCATION, "a")
	AND length(FIRSTNAME) <= 4
| keep FIRSTNAME, LOCATION
`);


addExample("sort: Multiple Fields", `
| source random records=200
| keep LOCATION, LASTNAME, FIRSTNAME, VALUE
| sort LOCATION, LASTNAME, FIRSTNAME
`);


addExample("sort: Reverse", `
# Highest values first, only the first 10
| source random records=200
| sort VALUE reverse=true
| top 10
`);


addExample("sort: Null Values", `
# Records without a lastname are at the end
| source random records=100
| keep LASTNAME, FIRSTNAME
| sort LASTNAME reversenulls=true
`);


addExample("keep", `
# Only these fields, in this order
| source random records=50
| keep LASTNAME, FIRSTNAME, VALUE
`);


addExample("remove", `
| source random records=50
| remove ID, URL, INDEX, LAST_LOGIN
`);


addExample("move", `
| source random records=50
| move before=ID INDEX, VALUE
| move after=LASTNAME LIKES_TIRAMISU
`);


addExample("rename", `
| source random records=50
| keep FIRSTNAME, LASTNAME, LIKES_TIRAMISU
| rename
	FIRSTNAME = "First Name"
	LASTNAME = "Last Name"
	LIKES_TIRAMISU = "Likes Tiramisu?"
`);


addExample("hide", `
# Hidden fields are not shown, but can still be used and downloaded
| source random records=50
| hide ID, URL, INDEX, TIME, LAST_LOGIN
`);


addExample("unhide", `
# Shows the field VALUE again
| source random records=50
| hide ID, URL, INDEX, TIME, LAST_LOGIN, VALUE
| unhide VALUE
`);



/*##################################################################################################
 # TAB: Stats
 #################################################################################################*/
addTab({
	id: "stats",
	name: "Stats",
	text: "Commands to group records and to calculate statistics."
});


addExample("stats: Groups", `
| source random records=1000
| stats
	by = LOCATION
	COUNT = count()
	AVG = avg(VALUE)
	MAX = max(VALUE)
| set AVG = round(AVG, 1)
| sort COUNT reverse=true
| top 10
`);


addExample("stats: Multiple Fields", `
| source random type=series records=500
| stats
	by = [WAREHOUSE, ITEM]
	TOTAL = sum(COUNT)
	MEDIAN = median(COUNT)
	P90 = perc(COUNT, 90)
	STDEV = stdev(COUNT)
| set STDEV = round(STDEV, 2)
| sort WAREHOUSE, ITEM
`);


addExample("stats: All Records", `
# Without "by", there is one record for everything
| source random records=1000
| stats
	RECORDS = count()
	NO_LASTNAME = countnulls(LASTNAME)
	LIKE_TIRAMISU = countif(LIKES_TIRAMISU, true)
	AVG = avg(VALUE)
| display as=panels menu=false
`);


addExample("statsmatrix: Basic", `
# One column for every value of CLASS
| source random type=series records=300
| sort CLASS
| statsmatrix
	column = CLASS
	row = ITEM
	COUNT = sum(COUNT)
| sort ITEM
`);


addExample("statsmatrix: Multiple Values", `
| source random type=series records=300
| sort CLASS
| statsmatrix
	column = CLASS
	row = [WAREHOUSE, ITEM]
	RECORDS = count()
	PRICE = max( round(PRICE, 2) )
| sort WAREHOUSE, ITEM
`);


addExample("aggregate: Groups", `
# Keeps all records, and adds the statistics to each of them
| source random records=200
| keep LOCATION, FIRSTNAME, VALUE
| aggregate
	by = LOCATION
	COUNT = count()
	MAX = max(VALUE)
| sort LOCATION
`);


addExample("aggregate: Share of Total", `
| source random records=20
| keep FIRSTNAME, VALUE
| aggregate TOTAL = sum(VALUE)
| set SHARE = round(VALUE / TOTAL * 100, 1)
| sort SHARE reverse=true
| formatfield SHARE = ['postfix', " %"]
`);


addExample("crates: Numbers", `
# Groups the values into ranges
| source random records=1000
| crates
	by = VALUE
	type = number
	step = 10
	name = RANGE
| stats
	by = RANGE
	COUNT = count()
	MIN = min(VALUE)
| sort MIN
| chart
	type = bar
	x = RANGE
	xtype = category
	y = COUNT
	height = "350px"
`);


addExample("crates: Alphabet", `
# Groups the names by their first letter
| source random records=1000
| crates
	by = FIRSTNAME
	type = alpha
	step = 3
	name = ALPHA
| stats
	by = ALPHA
	COUNT = count()
	NAMES = distinct(FIRSTNAME)
| sort ALPHA
| formatfield NAMES = ['list', "none"]
`);


addExample("crates: Time", `
# Rounds the time to 5 minutes
| source random records=1000
| crates
	by = TIME
	type = time
	step = 5
	timeunit = 'm'
| stats
	by = CRATE
	COUNT = count()
	AVG = avg(VALUE)
| set AVG = round(AVG, 1)
| sort CRATE
| formatfield CRATE = ['timestamp', "yyyy-MM-DD HH:mm"]
`);


addExample("topN: With Others", `
# The 5 highest values, the rest is one record
| source random records=1000
| stats
	by = LOCATION
	COUNT = count()
| topN
	n = 5
	value = COUNT
	label = LOCATION
	others = true
`);


addExample("topN: Chart", `
| source random type=series seriesCount=20 records=100
| stats
	by = ITEM
	COUNT = sum(COUNT)
| topN
	n = 4
	value = COUNT
	label = ITEM
	others = true
| chart
	type = pie
	by = ITEM
	y = COUNT
	height = "350px"
`);



/*##################################################################################################
 # TAB: Objects & Arrays
 #################################################################################################*/
addTab({
	id: "objects",
	name: "Objects & Arrays",
	text: 'Values can be objects like {a: 1, b: 2} or arrays like [1, 2, 3]. Create them, read and change their content, or turn them into columns and rows with "unbox".'
});


addExample("Objects: Create", `
| source empty records=5
| set
	# everything in the curly braces is taken as it is, it cannot contain fields or functions
	STATIC = {id: 1, name: "Tiramisu", vegetarian: true}

	# start with an empty object and add the values with a dot
	DYNAMIC = {}
	DYNAMIC.index = count()
	DYNAMIC.category = randomFrom(["Cake", "Cookie", "Ice Cream"])
	DYNAMIC.price.amount = random(3, 12) # creates an object in the object
	DYNAMIC.price.currency = "CHF"

	# or use a function: name, value, name, value, ...
	FUNCTION = object(
		  "index", count()
		, "tags", ["sweet", "italian"]
		, "size", object("height", 5, "width", 20)
	)
| formatfield
	[STATIC, DYNAMIC, FUNCTION] = ['list', "bullets", "10px", false]
`);


addExample("Objects: Read Values", `
| source empty
| set
	CAKE = {name: "Tiramisu", price: {amount: 8, currency: "CHF"}, layers: ["biscuit", "coffee", "cream"]}
	FIELD = "name"
| set
	NAME = CAKE.name
	AMOUNT = CAKE.price.amount
	THREE_CAKES = CAKE.price.amount * 3
	FIRST_LAYER = CAKE.layers[0] # the first value of an array has the index 0
	BY_FIELD = CAKE.[FIELD] # takes the name of the member from a field
	MISSING = CAKE.calories # returns null
| formatfield
	CAKE = ['list', "bullets", "10px", false]
`);


addExample("Objects: Change Values", `
| source empty
| set
	ORIGINAL = {name: "Tiramisu", price: 8}
	REFERENCE = ORIGINAL # the same object, it is changed as well
	CLONE = clone(ORIGINAL) # a copy, it stays as it is
| set
	ORIGINAL.price = 9
	ORIGINAL.isNew = true
| formatfield
	[ORIGINAL, REFERENCE, CLONE] = ['list', "bullets", "10px", false]
`);


addExample("tojson: Text to Object", `
# Text has to be converted before its values can be used
| source empty
| set
	TEXT = '{"name": "Tiramisu", "price": 8, "tags": ["sweet", "italian"]}'
	OBJECT = tojson(TEXT)
| set
	TYPE_OF_TEXT = type(TEXT)
	TYPE_OF_OBJECT = type(OBJECT)
	NAME = OBJECT.name
	TAGS = OBJECT.tags
| formatfield
	OBJECT = ['list', "bullets", "10px", false]
`);


addExample("objectLookup: Find by Key", `
# Uses an object as a list to replace codes with names
| metadata
	countries = {"CH": "Switzerland", "IT": "Italy", "SE": "Sweden"}
| source empty records=20
| set
	CODE = randomFrom(["CH", "IT", "SE", "XX"])
	COUNTRY = objectLookup(meta(countries), CODE) # null if it is not in the list
| nullto value="Unknown" fields=[COUNTRY]
`);


addExample("unbox: Object to Columns", `
# Every member of the object becomes a column
| source json data='[
	  {id: 1, name: "Tiramisu", details: {price: 8, origin: "Italy"} }
	, {id: 2, name: "Cheesecake", details: {price: 7, origin: "Greece"} }
	, {id: 3, name: "Brownie", details: {price: 4, origin: "USA", vegan: true} }
]'
| unbox id, name, details
	replace = true # without this, the column "details" is kept
`);


addExample("unbox: Array to Rows", `
# Every value of the array becomes a row, the other fields are copied
| source json data='[
	  {id: 1, name: "Tiramisu", ingredients: ["biscuit", "coffee", "mascarpone"] }
	, {id: 2, name: "Cheesecake", ingredients: ["biscuit", "cream cheese"] }
	, {id: 3, name: "Brownie", ingredients: ["chocolate", "butter", "sugar", "eggs"] }
]'
| unbox ingredients
`);


addExample("maparrays: Columns to Rows", `
# Many web services return a separate array for every column
| source json data='{
	  "day": ["Monday", "Tuesday", "Wednesday", "Thursday"]
	, "cakes": [12, 18, 9, 21]
	, "isOpen": [true, true, false, true]
}'
| maparrays day, cakes, isOpen
	name = "merged"
	replace = true
| unbox merged # one row for every object
| unbox merged replace=true # one column for every member
`);


addExample("Arrays: Read and Change", `
| source empty
| set
	CAKES = ["Tiramisu", "Brownie", "Cheesecake"]
	FIRST = CAKES[0]
	LENGTH = length(CAKES)
	HAS_BROWNIE = contains(CAKES, "Brownie")
	INDEX_OF_BROWNIE = indexof(CAKES, "Brownie") # -1 if it is not in the array
	CHANGED = clone(CAKES) # without clone(), CAKES would be changed too
| set
	CHANGED[1] = "Blondie"
`);


addExample("Arrays: Add, Join, Reverse, Split", `
| source empty
| set
	NUMBERS = [1, 2, 3, 3, 4]
	ADDED = arrayAdd(clone(NUMBERS), 5)
	JOINED = arrayConcat(NUMBERS, ["a", "b"], "c")
	NO_DUPLICATES = arrayDedup(NUMBERS)
	REVERSED = arrayReverse(NUMBERS)
	SPLITTED = arraySplit(NUMBERS, 2) # arrays with up to two values
`);


addExample("Arrays: From and To Text", `
| source empty
| set
	TEXT = "Tiramisu, Brownie, Cheesecake"
	ARRAY = split(TEXT, ", ")
	LAST = ARRAY[2]
	WITH_SEPARATOR = arrayStringify(ARRAY, ";", "") # no quotes
	WITH_QUOTES = arrayStringify(ARRAY, ",", "'")
`);


addExample("arrayLookup: Find in a List", `
# Searches the first object where "code" has the value of CODE, and returns its "capital"
| globals
	countries = [
		  {"code": "CH", "name": "Switzerland", "capital": "Bern"}
		, {"code": "IT", "name": "Italy", "capital": "Rome"}
		, {"code": "SE", "name": "Sweden", "capital": "Stockholm"}
	]
| source empty records=20
| set
	CODE = randomFrom(["CH", "IT", "SE"])
	NAME = arrayLookup(globals(countries), "code", CODE, "name")
	CAPITAL = arrayLookup(globals(countries), "code", CODE, "capital")
`);


addExample("stats: Collect Values in Arrays", `
| source random records=60
| stats
	by = FIRSTNAME
	COUNT = count()
	VALUES = array(VALUE) # all values, sorted
	LOCATIONS = distinct(LOCATION) # every location only once
| set NUMBER_OF_LOCATIONS = length(LOCATIONS)
| sort FIRSTNAME
| formatfield
	LOCATIONS = ['list', "bullets", "10px", false]
`);



/*##################################################################################################
 # TAB: Time
 #################################################################################################*/
addTab({
	id: "time",
	name: "Time",
	text: "Time is a number: the milliseconds since 1970-01-01 00:00:00 UTC. Functions calculate with it and turn it into text. Many examples use the time frame that is selected above the editor."
});


addExample("Selected Time Frame", `
# Select another time frame above the editor and execute the query again
| source empty
| set
	EARLIEST = earliest("yyyy-MM-dd HH:mm:ss")
	LATEST = latest("yyyy-MM-dd HH:mm:ss")
	NOW = now("yyyy-MM-dd HH:mm:ss")
	EARLIEST_MILLIS = earliest() # without a format: milliseconds
	LATEST_MILLIS = latest()
	MINUTES = timeframeDuration("m")
`);


addExample("timeformat: Formats", `
# The formatted text is also part of an export
| source empty
| set
	MILLIS = timeparse("yyyy-MM-dd HH:mm:ss", "2026-04-05 16:07:08")
| set
	ISO = timeformat("yyyy-MM-dd'T'HH:mm:ss", MILLIS)
	EUROPE = timeformat("dd.MM.yyyy HH:mm", MILLIS)
	USA = timeformat("MM/dd/yyyy hh:mm a", MILLIS)
	LONG = timeformat("EEEE, d MMMM yyyy", MILLIS)
	SHORT = timeformat("E d MMM", MILLIS)
	ONLY_TIME = timeformat("HH:mm:ss.SSS", MILLIS)
| display as=properties
`);


addExample("formatfield: Date and Timestamp", `
# The value stays in milliseconds, only the display changes. So it can still be sorted.
# The format is different here: use "DD" for the day, and not "dd"
| source random records=50
| keep FIRSTNAME, LAST_LOGIN, TIME
| set
	LOGIN_SWISS = LAST_LOGIN
	ONLY_TIME = TIME
| sort TIME reverse=true
| formatfield
	LAST_LOGIN = ['date']
	LOGIN_SWISS = ['date', "DD.MM.YYYY"]
	TIME = ['timestamp']
	ONLY_TIME = ['timestamp', "HH:mm:ss"]
`);


addExample("Time Zones: Browser and UTC", `
# The last parameter is "useUTC"
| source empty
| set
	MILLIS = now()
	BROWSER = timeformat("yyyy-MM-dd HH:mm:ss", MILLIS)
	UTC = timeformat("yyyy-MM-dd HH:mm:ss", MILLIS, true)
	NOW_BROWSER = now("yyyy-MM-dd HH:mm:ss")
	NOW_UTC = now("yyyy-MM-dd HH:mm:ss", 0, "m", true)
`);


addExample("timeparse: Text to Time", `
# The text is read as UTC. Therefore it is also displayed as UTC, to get the same time again.
| source csv data="
FORMAT;TEXT
yyyy-MM-dd HH:mm:ss;2026-04-05 16:07:08
dd.MM.yyyy;05.04.2026
yyyy/MM/dd HH:mm;2026/04/05 16:07
yyyy-MM-dd HH:mm:ssZ;2026-04-05 16:07:08+0200"
	separator = ";"
| set
	MILLIS = timeparse(FORMAT, TEXT)
	UTC = timeformat("yyyy-MM-dd HH:mm:ss", MILLIS, true)
`);


addExample("timeoffset: Add and Subtract", `
| source empty
| set
	TIME = timeparse("yyyy-MM-dd HH:mm", "2026-01-31 12:00")
| set
	UTC = timeformat("yyyy-MM-dd HH:mm", TIME, true)
	PLUS_90_MINUTES = timeformat("yyyy-MM-dd HH:mm", timeoffset(TIME, 90, "m"), true)
	MINUS_12_HOURS = timeformat("yyyy-MM-dd HH:mm", timeoffset(TIME, -12, "h"), true)
	PLUS_7_DAYS = timeformat("yyyy-MM-dd HH:mm", timeoffset(TIME, 7, "d"), true)
	PLUS_1_MONTH = timeformat("yyyy-MM-dd HH:mm", timeoffset(TIME, 1, "M"), true) # the last day of February
	MINUS_1_YEAR = timeformat("yyyy-MM-dd HH:mm", timeoffset(TIME, -1, "y"), true)
| display as=properties
`);


addExample("timetruncate and timeround", `
# Truncate sets everything smaller to zero. Round goes to the nearest step, for example of 15 minutes.
# Both calculate in UTC.
| source empty
| set
	TIME = timeparse("yyyy-MM-dd HH:mm:ss", "2026-04-05 16:53:38")
| set
	UTC = timeformat("yyyy-MM-dd HH:mm:ss", TIME, true)
	TRUNCATE_MINUTE = timeformat("yyyy-MM-dd HH:mm:ss", timetruncate(TIME, "m"), true)
	TRUNCATE_HOUR = timeformat("yyyy-MM-dd HH:mm:ss", timetruncate(TIME, "h"), true)
	TRUNCATE_DAY = timeformat("yyyy-MM-dd HH:mm:ss", timetruncate(TIME, "d"), true)
	ROUND_5_MINUTES = timeformat("yyyy-MM-dd HH:mm:ss", timeround(TIME, 5, "m"), true)
	ROUND_15_MINUTES = timeformat("yyyy-MM-dd HH:mm:ss", timeround(TIME, 15, "m"), true)
	ROUND_2_HOURS = timeformat("yyyy-MM-dd HH:mm:ss", timeround(TIME, 2, "h"), true)
| display as=properties
`);


addExample("Duration between Two Times", `
| source csv data="
TASK,START,END
Mix,2026-04-05 14:00:00,2026-04-05 14:12:30
Bake,2026-04-05 14:15:00,2026-04-05 15:00:00
Cool Down,2026-04-05 15:00:00,2026-04-06 09:30:00"
| set
	DURATION = timeparse("yyyy-MM-dd HH:mm:ss", END) - timeparse("yyyy-MM-dd HH:mm:ss", START)
	MINUTES = DURATION / 1000 / 60
| formatfield
	DURATION = ['duration', "ms"]
`);


addExample("earliestSet: Last 7 Days", `
# Uses its own time frame, and ignores the one that is selected
| execute earliestSet(null, -7, "d") latestSet(null, 0, "d")
| source random records=500
| set DAY = timeformat("yyyy-MM-dd", TIME)
| stats
	by = DAY
	FIRST = min(TIME) # time as a number, to sort the days
	COUNT = count()
	AVERAGE = avg(VALUE)
| sort FIRST
| remove FIRST
| formatfield
	AVERAGE = ['decimals', 1]
`);


addExample("timeframeOffset: Previous Time Frame", `
# Left the selected time frame, right the one before
| globals multidisplay=2
| metadata
	name = "Selected"
	title = true
| source random records=20
| keep FIRSTNAME, VALUE, TIME
| sort TIME reverse=true
| formatfield TIME = ['timestamp']
;
| metadata
	name = "Previous"
	title = true
| execute timeframeOffset(-1)
| source random records=20
| keep FIRSTNAME, VALUE, TIME
| sort TIME reverse=true
| formatfield TIME = ['timestamp']
`);


addExample("interval: Chart with Fitting Steps", `
# The size of a step depends on the selected time frame
| execute intervalpoints(30) # not more than 30 steps
| source random records=2000
| crates
	by = TIME
	type = time
	step = interval()
	timeunit = intervalunit()
	name = CRATE
| stats
	by = CRATE
	COUNT = count()
| sort CRATE
| chart
	type = bar
	x = CRATE
	y = COUNT
`);


addExample("Group by Weekday", `
| execute earliestSet(null, -28, "d") latestSet(null, 0, "d")
| source random records=1000
| set
	WEEKDAY = timeformat("e EEEE", TIME) # "e" is the number of the day in the week, it sorts the days
| stats
	by = WEEKDAY
	COUNT = count()
| sort WEEKDAY
| chart
	type = bar
	x = WEEKDAY
	xtype = category
	y = COUNT
`);



/*##################################################################################################
 # TAB: Compare
 #################################################################################################*/
addTab({
	id: "compare",
	name: "Compare",
	text: 'The command "resultcompare" compares the results of two queries. Queries are separated by a semicolon.'
});


addExample("Two Results", `
${PRICES_OLD}
; # ===== second query =====
${PRICES_NEW}
; # ===== compares both results =====
| resultcompare by=PRODUCT
`);


addExample("Current and Previous", `
# Statistics of two random results
| source random records=2000
| stats
	by = FIRSTNAME
	COUNT = count()
	VALUE = avg(VALUE)
;
| mimic # executes the commands of the query above again
| resultcompare by=FIRSTNAME
| sort "VALUE_%" reverse=true
`);


addExample("Time Frames", `
# Compares the selected time frame with the one before
| metadata shiftBy=-1
| execute timeframeoffset(meta(shiftBy))
| source random records=2000
| stats
	by = FIRSTNAME
	TIME = first(TIME)
	VALUE = avg(VALUE)
;
| metadata shiftBy=0
| mimic
;
| resultcompare by=FIRSTNAME
| sort FIRSTNAME
| formatfield
	[TIME_A, TIME_B] = ['timestamp', "yyyy-MM-DD HH:mm:ss"]
	TIME_Diff = ['duration', "ms"]
`);


addExample("Labels", `
${PRICES_OLD}
;
${PRICES_NEW}
;
| resultcompare
	by = PRODUCT
	labelOld = " (Old)"
	labelYoung = " (New)"
	labelDiff = " (Diff)"
	labelDiffPercent = " (%)"
`);


addExample("Only Percent", `
# Numbers are compared in percent, everything else is not compared
${PRICES_OLD}
;
${PRICES_NEW}
;
| resultcompare
	by = PRODUCT
	absolute = false
	strings = false
	booleans = false
`);


addExample("Percent Format", `
${PRICES_OLD}
;
${PRICES_NEW}
;
| resultcompare
	by = PRODUCT
	absolute = false
	percentformat = [
		  ['percent', 1, -1, "bg", ""]
		, ['align', "center"]
	]
`);


addExample("Multiple Fields", `
# A record is identified by two fields
| source random type=series seriesCount=8 records=50
| stats
	by = [WAREHOUSE, ITEM]
	COUNT = sum(COUNT)
| sort WAREHOUSE, ITEM
;
| resultcopy
| set COUNT = COUNT + random(-200, 200)
;
| resultcompare by=[WAREHOUSE, ITEM]
`);


addExample("Only Changes", `
# Shows the products with another price
${PRICES_OLD}
;
${PRICES_NEW}
;
| resultcompare by=PRODUCT
| filter PRICE_A != null AND PRICE_B != null AND PRICE_A != PRICE_B
| keep PRODUCT, PRICE_A, PRICE_B, PRICE_Diff, "PRICE_%"
`);


addExample("By Name", `
# Chooses the results by their names, the one in the middle is not compared
| metadata name="January"
${PRICES_OLD}
;
| metadata name="Other"
| source random records=5
;
| metadata name="February"
${PRICES_NEW}
;
| resultcompare
	results = ["January", "February"]
	by = PRODUCT
`);



/*##################################################################################################
 # TAB: Web
 #################################################################################################*/
addTab({
	id: "web",
	name: "Web",
	text: 'The source "web" loads data from the internet. The servers of these examples permit requests of other websites (CORS), many others do not.'
});


addExample("JSON", `
| source web
	url = "https://jsonplaceholder.typicode.com/users"
| unbox # gets the values out of the objects
	replace=true
	name
	email
	address.city
	company.catchPhrase
`);


addExample("Weather Forecast", `
# The next days in Zurich
| source web
	url = "https://api.open-meteo.com/v1/forecast?latitude=47.37&longitude=8.54&hourly=temperature_2m,precipitation&forecast_days=5"
| unbox hourly replace=true
| maparrays time, temperature_2m, precipitation name="HOUR"
| unbox HOUR replace=true
| unbox HOUR replace=true
| rename temperature_2m="Temperature (°C)" precipitation="Precipitation (mm)"
| set time = timeparse("yyyy-MM-dd'T'HH:mm", time)
| chart
	type = area
	x = time
	y = ["Temperature (°C)", "Precipitation (mm)"]
	ymin = null
	pointradius = 0
	height = "400px"
`);


addExample("CSV", `
# Prices of stocks from 2000 to 2010
| source web
	as = csv
	url = "https://cdn.jsdelivr.net/npm/vega-datasets@2.9.0/data/stocks.csv"
| set date = timeparse("MMM d yyyy", date)
| chart
	type = line
	by = symbol
	x = date
	y = price
	pointradius = 0
	height = "400px"
`);


addExample("Scatter Chart", `
# Power and consumption of cars
| source web
	url = "https://cdn.jsdelivr.net/npm/vega-datasets@2.9.0/data/cars.json"
| filter Horsepower != null AND Miles_per_Gallon != null
| chart
	type = scatter
	by = Origin
	x = Horsepower
	xtype = linear
	y = Miles_per_Gallon
	xlabel = "Horsepower"
	ylabel = "Miles per Gallon"
	height = "400px"
`);


addExample("XML", `
# Libraries used by a Java project
| source web
	as = xml
	url = "https://cdn.jsdelivr.net/gh/junit-team/junit4@r4.13.2/pom.xml"
| filter contains(key, "dependencies.dependency") AND text != ""
| keep key, tag, text
`);


addExample("HTML Tables", `
# Reads a table of an article of Wikipedia
| source web
	as = htmltables
	url = "https://en.wikipedia.org/api/rest_v1/page/html/List_of_highest_mountains_on_Earth"
| filter length(data) > 5
| unbox data replace=true
| top 50
`);


addExample("Lines", `
# Reads a text file and searches for links
| source web
	as = lines
	url = "https://cdn.jsdelivr.net/npm/jquery@3.6.0/README.md"
| filter contains(line, "(https://") == true
| set LINK = extractBounds(line, "(", ")")
| keep LINK, line
`);


addExample("HTTP Response", `
# Status, headers and content of the response
| source web
	as = http
	url = "https://jsonplaceholder.typicode.com/todos/1"
| display as=properties
`);


addExample("Send Data", `
| source web
	method = "POST"
	url = "https://jsonplaceholder.typicode.com/posts"
	headers = {'Content-Type': 'application/json; charset=UTF-8'}
	body = {
		  "title": "Hello"
		, "body": "This is only a test, the server does not save anything."
		, "userId": 2
	}
`);


addExample("Multiple Addresses", `
# One request for every value
| source web
	each = [1, 2, 3]
	url = "https://jsonplaceholder.typicode.com/users/"+sourceEach()
| keep id, name, email, phone
`);


addExample("Pagination", `
# Loads page 1 to 3
| source web
	url = "https://jsonplaceholder.typicode.com/posts?_limit=5&_page="+sourcepage()
	pagination = true
	pageinitial = 1
	page = sourcepage() + 1
	pageend = (sourcepage() > 3) # sourcepage() is already the next page
	pagemax = 10
| keep id, title
`);


addExample("Pagination check Response", `
# Loads all pages, the response of every page contains the address of the next one
| source web
	url = "https://rickandmortyapi.com/api/episode?page="+sourcepage()
	pagination = true
	pageinitial = 1
	page = extractBounds(sourceWebResponse().body, 'page=', '","prev"') # extract next page, stop if not found(null)
	pagemax = 10
	pageend = (sourceWebResponse().status >= 400 # stop pagination if status is bad
			OR contains(sourceWebResponse().body, '"results"') == false ) # stop pagination if body does not contain the string
| unbox results replace=true # one record for every episode
| unbox results replace=true # one column for every value
| keep id, episode, name, air_date
`);


addExample("Join", `
# Combines the answers of two requests
| source web url="https://jsonplaceholder.typicode.com/users"
| keep id, name
;
| source web url="https://jsonplaceholder.typicode.com/todos"
| stats
	by = userId
	TASKS = count()
	DONE = countif(completed, true)
;
| resultjoin on=[id, userId]
| keep name, TASKS, DONE
| sort DONE reverse=true
`);



/*##################################################################################################
 # TAB: Multi Queries & Results
 #################################################################################################*/
addTab({
	id: "multi",
	name: "Multi Queries & Results",
	text: 'Multiple queries are separated by a semicolon. Commands like "resultjoin" work with the results of the previous queries.'
});


addExample("Side by Side", `
| globals multidisplay=2 # number of columns
| metadata name="Some People" title=true
| source random records=10
| keep LOCATION, VALUE
;
| metadata name="By Location" title=true
| source random records=300
| stats by=LOCATION AVG=avg(VALUE)
| set AVG = round(AVG, 1)
| chart type=bar x=LOCATION xtype=category y=AVG height="300px"
`);


addExample("Dashboard", `
| globals multidisplay=true # every query defines its own width
| metadata name="Requests" title=true multipercent=100
| source random type=stats seriesCount=2 records=100
| chart type=area by=STATISTIC x=TIME y=COUNT height="250px"
;
| metadata name="By Statistic" title=true multipercent=30
| resultcopy "Requests"
| chart type=doughnut by=STATISTIC x=TIME y=COUNT height="250px"
;
| metadata name="Status" title=true multipercent=30
| source random records=40
${RECORD_COLORS}
| sort VALUE reverse=true
| display as=statustiles menu=false
;
| metadata name="Highest Values" title=true multipercent=40
| source random records=100
| keep FIRSTNAME, LOCATION, VALUE
| sort VALUE reverse=true
| top 5
| display menu=false
`);


addExample("resultcompare", `
${PRICES_OLD}
;
${PRICES_NEW}
;
| resultcompare by=PRODUCT
`);


addExample("resultconcat", `
# Combines the results of all previous queries
| source random records=3
| keep FIRSTNAME, VALUE
| set QUERY = "first"
;
| source random records=5
| keep FIRSTNAME, VALUE
| set QUERY = "second"
;
| resultconcat
`);


addExample("resultconcat: By Name", `
| metadata name="One"
| source random records=3
| keep FIRSTNAME, VALUE
| set QUERY = "One"
;
| metadata name="Two" title=true
| source random records=5
| keep FIRSTNAME, VALUE
| set QUERY = "Two"
;
| metadata name="Three"
| source random records=4
| keep FIRSTNAME, VALUE
| set QUERY = "Three"
;
| metadata name="One and Three" title=true
| resultconcat "One", "Three"
`);


addExample("resultcopy", `
# Shows the same data in two ways
| globals multidisplay=2
| metadata name="Original" title=true
| source random records=4
| keep FIRSTNAME, LIKES_TIRAMISU, VALUE
| display menu=false
;
| metadata name="Copy" title=true
| resultcopy
| display as=panels menu=false
`);


addExample("resultjoin: Left", `
# Keeps all records of the first result
| record
	[ID, NAME, CITY_ID]
	[1, "Aurora", 10]
	[2, "Hera",   20]
	[3, "Luna",   99]
;
| record
	[ID, CITY]
	[10, "Zurich"]
	[20, "Athens"]
;
| resultjoin
	on = [CITY_ID, ID]
	join = left
`);


addExample("resultjoin: Inner", `
# Keeps only the records that exist in both results
| globals multidisplay=3
| metadata name="People" title=true
| record
	[ID, NAME, CITY_ID]
	[1, "Aurora", 10]
	[2, "Hera",   20]
	[3, "Luna",   99]
;
| metadata name="Cities" title=true
| record
	[ID, CITY]
	[10, "Zurich"]
	[20, "Athens"]
;
| metadata name="Joined" title=true
| resultjoin
	on = [CITY_ID, ID]
	join = inner
	remove = false # also show the original results
`);


addExample("resultremove", `
# Removes a result that should not be shown
| metadata name="People"
| source random records=20
| keep FIRSTNAME, VALUE
;
| metadata name="Highest Values" title=true
| resultcopy "People"
| sort VALUE reverse=true
| top 5
| resultremove "People"
`);


addExample("mimic: Repeat a Query", `
| globals multidisplay=2
| metadata name="First" title=true
| source random records=10
| keep FIRSTNAME, VALUE
| sort VALUE reverse=true
;
| metadata name="Second" title=true
| mimic # executes the commands of the previous query
`);


addExample("mimic: Template", `
| metadata
	name = "format"
	template = true # is not executed
| formatfield VALUE = ['threshold', 0, 20, 40, 60, 80, "bg"]
| display as=table menu=false
;
| record
	[NAME, VALUE]
	["Aurora", 44]
	["Hera", 77]
| mimic name="format"
;
| record
	[NAME, VALUE]
	["Luna", 66]
	["Vera", 12]
| mimic name="format"
`);



/*##################################################################################################
 # TAB: Data Analytics & Finance
 #################################################################################################*/
addTab({
	id: "analytics",
	name: "Data Analytics & Finance",
	text: "Commands for time series, prices and statistical analysis."
});


addExample("bollbands", `
# Bollinger Bands: moving average with an upper and a lower limit
| source random type=trading seriesCount=1 records=200
| sort TIME
| bollbands by=NAME field=CLOSE period=20 precision=5
| chart
	by = NAME
	x = TIME
	y = [CLOSE, 'boll-upper', 'boll-movavg', 'boll-lower']
	ymin = null
	pointradius = 0
	height = "400px"
`);


addExample("changepoint", `
# Finds the points where the level of the values changes
| source random type=series seriesCount=1 records=200
| sort TIME
| changepoint
	by = [WAREHOUSE, ITEM]
	field = COUNT
	name = "change"
	period = 12
	sensitivity = 1.5
| chart
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = [COUNT, 'change']
	ymin = null
	height = "400px"
`);


addExample("crates", `
# Distribution of the price changes in percent
| source random type=trading seriesCount=1 records=500
| set CHANGE = round((CLOSE - OPEN) / OPEN * 100) # crates needs whole numbers
| crates
	by = CHANGE
	type = number
	step = 2
	name = RANGE
| stats
	by = RANGE
	COUNT = count()
	MIN = min(CHANGE)
| sort MIN
| chart
	type = bar
	x = RANGE
	xtype = category
	y = COUNT
	height = "400px"
`);


addExample("decompose", `
# Splits the values into trend, seasonal and residual
| source random type=series seriesCount=1 records=200
| sort TIME
| decompose
	by = [WAREHOUSE, ITEM]
	field = COUNT
	period = 12
	precision = 2
	multiplicative = false
| chart
	by = [WAREHOUSE, ITEM]
	type = area
	x = TIME
	y = [COUNT, 'trend', 'seasonal', 'residual']
	ymin = null
	multichart = true
	multichartcolumns = 1
	height = "150px"
`);


addExample("forwardfill", `
# Replaces missing values with the previous one
| source random type=series seriesCount=1 records=100
| set
	ORIGINAL = random(0, 100, 50) # 50% of the values are null
	FILLED = ORIGINAL
| sort TIME
| forwardfill FILLED
| chart
	x = TIME
	y = [FILLED, ORIGINAL]
	height = "400px"
`);


addExample("index", `
# Compares the development of prices, every series starts with 100
| source random type=trading seriesCount=3 records=200
| sort TIME
| index
	by = SYMBOL
	field = CLOSE
	name = "index"
	base = 100
| chart
	by = SYMBOL
	x = TIME
	y = 'index'
	ymin = null
	pointradius = 0
	height = "400px"
`);


addExample("movavg", `
# Moving averages of 5 and 30 values
| source random type=trading seriesCount=1 records=200
| sort TIME
| movavg by=NAME field=CLOSE name="SMA-5" period=5 precision=5
| movavg by=NAME field=CLOSE name="SMA-30" period=30 precision=5
| chart
	by = NAME
	x = TIME
	y = [CLOSE, 'SMA-5', 'SMA-30']
	ymin = null
	pointradius = 0
	height = "400px"
`);


addExample("movdiff", `
# Difference in percent to the previous values, shows the direction of the trend
| source random type=trading seriesCount=1 records=200
| sort TIME
| movavg by=NAME field=CLOSE name="SMA-10" period=10 precision=5
| movdiff by=NAME field='SMA-10' name="movdiff" period=12 precision=5
| chart
	by = NAME
	type = area
	x = TIME
	y = 'movdiff'
	ymin = null
	pointradius = 0
	height = "400px"
`);


addExample("movoutlier", `
# Outliers compared to the values around them
| source random type=series seriesCount=1 records=200
| set COUNT = if(random(0, 100) < 95, COUNT, COUNT * 4) # adds some outliers
| sort TIME
| movoutlier
	by = [WAREHOUSE, ITEM]
	field = COUNT
	name = "movoutlier"
	period = 16
	sensitivity = 1.5
| chart
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = [COUNT, 'movoutlier']
	ymin = null
	multichart = true
	multichartcolumns = 1
	height = "250px"
`);


addExample("movstdev", `
# Moving standard deviation, shows how much prices change
| source random type=trading seriesCount=1 records=200
| sort TIME
| movstdev by=NAME field=CLOSE name="stdev-10" period=10 precision=5
| movstdev by=NAME field=CLOSE name="stdev-30" period=30 precision=5
| chart
	by = NAME
	type = area
	x = TIME
	y = ['stdev-10', 'stdev-30']
	pointradius = 0
	height = "400px"
`);


addExample("outlier", `
# Outliers compared to all values
| source random type=series seriesCount=1 records=200
| set COUNT = if(random(0, 100) < 95, COUNT, COUNT * 4) # adds some outliers
| sort TIME
| outlier
	by = [WAREHOUSE, ITEM]
	field = COUNT
	name = "outlier"
	sensitivity = 1.5
| chart
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = [COUNT, 'outlier']
	ymin = null
	multichart = true
	multichartcolumns = 1
	height = "250px"
`);


addExample("percentiles", `
# Shows how many percent of the values are lower
| source random type=series seriesCount=1 records=200
| percentiles PERCENTILE = PRICE
| chart
	type = area
	x = PERCENTILE
	xtype = linear
	y = PRICE
	xlabel = "Percentile"
	ylabel = "Price"
	pointradius = 0
	height = "400px"
`);


addExample("psar", `
# Parabolic SAR (stop and reverse), shows when a trend turns
| source random type=trading seriesCount=1 records=100
| sort TIME
| psar
	by = NAME
	high = HIGH
	low = LOW
	name = "PSAR"
	precision = 3
| chart
	by = NAME
	x = TIME
	y = [CLOSE, PSAR]
	ymin = null
	height = "400px"
`);


addExample("resultcompare", `
# Compares prices before and after a random change of up to 20%
| source random type=trading seriesCount=8 records=50
| stats
	by = SYMBOL
	AVG = avg(CLOSE)
	HIGHEST = max(HIGH)
| set AVG = round(AVG, 2)
;
| resultcopy
| set
	AVG = round(AVG * randomFloat(0.8, 1.2), 2)
	HIGHEST = round(HIGHEST * randomFloat(0.8, 1.2), 2)
;
| resultcompare
	by = SYMBOL
	labelOld = " (Before)"
	labelYoung = " (After)"
| sort "AVG_%" reverse=true
`);


addExample("rsi", `
# Relative Strength Index, above 70 is overbought and below 30 oversold
| source random type=trading seriesCount=1 records=150
| sort TIME
| rsi by=NAME field=CLOSE period=14 precision=2
| chart
	by = NAME
	type = area
	x = TIME
	y = 'rsi14'
	ymin = 0
	ymax = 100
	pointradius = 0
	height = "400px"
	thresholds = [
		  [0, 30, "cfw-green", "Oversold"]
		, [70, 100, "cfw-red", "Overbought"]
	]
`);


addExample("score", `
# Rates records with weighted rules: name = [weight, value]
| source random type=batchjobs seriesCount=10 records=1
| keep SERVICE, NAME, DURATION, RESULTS, ERRORS
| score
	scorefield = "SCORE"
	detailsfield = "DETAILS"
	'duration' = [ 1, if(DURATION < 1800000, 100, 40) ]
	'results' = [ 2, if(RESULTS > 5000, 100, 60) ]
	'errors' = [ 4, if(ERRORS == 0, 100, 0) ]
| sort SCORE reverse=true
| set SCORE = round(SCORE, 1)
| formatfield
	DURATION = duration
	SCORE = ['postfix', " %"]
	DETAILS = ['list', "bullets", "10px", false]
`);



/*##################################################################################################
 # TAB: Debugging
 # Some of these examples show messages on purpose, they are listed in test/support/exampleMessages.js
 #################################################################################################*/
addTab({
	id: "debugging",
	name: "Debugging",
	text: "Ways to find out why a query does not return what you expect: show values while the query is running, turn off parts of the query, and check the data."
});


addExample("Error: Typing Mistake", `
# The command "filter" is written wrong. The message shows what the problem is, and the table
# below it how the query was read until there. Correct the command and execute the query again.
| source random records=10
| keep FIRSTNAME, VALUE
| filtr VALUE > 50
`);


addExample("set: Show Values per Record", `
# Write every step of a formula into its own field, to see where it goes wrong.
# Remove the fields again when the formula works.
| record
	[PRODUCT, TAGS]
	["Tiramisu", "dessert,coffee,cold"]
	["Espresso", "drink,coffee,hot"]
	["Lasagna", "main,warm"]
| set
	TEST_SPLIT = split(TAGS, ",")
	TEST_LENGTH = length(TEST_SPLIT)
	TEST_SECOND = TEST_SPLIT[1]
	IS_COFFEE = (TEST_SECOND == "coffee")
`);


addExample("message(): Show Values", `
# The function shows a value above the result and returns the same value.
# So you can put it around any part of a formula, without changing the result.
| record
	[PRODUCT, PRICE, SOLD]
	["Tiramisu", 6.5, 120]
	["Espresso", 3.2, 310]
| set
	TOTAL = message(PRICE * SOLD, "INFO")
	WITH_TAX = round( message(TOTAL * 1.08, "SUCCESS") )
`);


addExample("message: Show Problems in the Data", `
# The command shows a message for every record that matches a condition
| record
	[PRODUCT, PRICE]
	["Tiramisu", 6.5]
	["Espresso", -3.2]
	["Lasagna", null]
	["Panna Cotta", 5.8]
| message
	mode = 'all'
	[(PRICE == null), "ERROR", "No price: "+PRODUCT]
	[(PRICE < 0), "WARNING", "Negative price: "+PRODUCT+" ("+PRICE+")"]
`);


addExample("off: Turn Off Commands", `
# A command with "off" in front of it is ignored. Remove "off" to use the command again.
# With "#" you can turn off a single line.
| source random records=100
| off filter VALUE > 90
| keep
	FIRSTNAME
	# LASTNAME
	LOCATION
	VALUE
| sort VALUE reverse=true
`);


addExample("Comment /*", `
# To check what a query is doing up to a certain point, you can disable a whole section using "/* */" comment style.
# The ending "*/" is not mandatory if you want to comment everything until the end of the query.
# Tip: place cursor on the "/*" line and use Alt + Up/Down to move it around
| source random
| set INDEX = INDEX * 5
/*
| filter LIKES_TIRAMISU == true
| stats	by=[FIRSTNAME] count()
| display as=csv
`);


addExample("Count Records after Every Step", `
# Shows which filter removes too many records
| source random records=1000
| aggregate ALL = count()
| filter VALUE >= 50
| aggregate AFTER_VALUE = count()
| filter LIKES_TIRAMISU == true
| aggregate AFTER_TIRAMISU = count()
| keep ALL, AFTER_VALUE, AFTER_TIRAMISU
| top 1
`);


addExample("Inspect JSON", `
# All fields of the first record, with the values as they are without any format
| source random records=1000
| top 1
| display as=json
`);


addExample("type(): Check the Type", `
# Every value has a type. "+" adds numbers, everything else is joined to a text.
| source json data=\`[
	  {"NAME": "Number", "VALUE": 42}
	, {"NAME": "Text with digits", "VALUE": "42"}
	, {"NAME": "Text with unit", "VALUE": "42 CHF"}
	, {"NAME": "Boolean", "VALUE": true}
	, {"NAME": "Array", "VALUE": [4, 2]}
	, {"NAME": "Object", "VALUE": {"a": 42}}
	, {"NAME": "Null", "VALUE": null}
]\`
| set
	TYPE = type(VALUE)
	PLUS_ONE = VALUE + 1
`);


addExample("Null, Undefined or Empty?", `
# There are three kinds of "no value", and every function handles them differently
| record
	[NAME, VALUE]
	["Text", "Tiramisu"]
	["Empty Text", ""]
	["Null", null]
	["Undefined"] # has no field VALUE
| set
	IS_UNDEFINED = isundef(VALUE)
	IS_NULL = isnull(VALUE)
	IS_NULL_OR_EMPTY = isnullorempty(VALUE)
`);


addExample("countnulls: Find Missing Values", `
# How many values are missing in each field
| source random records=500
| stats
	RECORDS = count()
	FIRSTNAME = countnulls(FIRSTNAME)
	LOCATION = countnulls(LOCATION)
	LIKES_TIRAMISU = countnulls(LIKES_TIRAMISU)
	VALUE = countnulls(VALUE)
| display as=properties
`);


addExample("Find Invisible Characters", `
# Only one of these names is equal to "Aurora", the others contain blanks or a tab
| source json data=\`[
	  {"NAME": "Aurora"}
	, {"NAME": "Aurora  "}
	, {"NAME": "  Aurora"}
	, {"NAME": "Aurora\\t"}
]\`
| set
	VISIBLE = "["+NAME+"]"
	LENGTH = length(NAME)
	IS_EQUAL = (NAME == "Aurora")
	IS_EQUAL_TRIMMED = (trim(NAME) == "Aurora")
| formatfield VISIBLE = ['whitespace']
`);


addExample("literal(): Text or Field?", `
# If a text is the name of a field, it is replaced with the value of this field
| source random records=5
| keep FIRSTNAME
| set
	FIELD = FIRSTNAME
	ALSO_FIELD = "FIRSTNAME"
	TEXT = literal("FIRSTNAME")
`);


addExample("Execution Time", `
# The title contains the duration of every query, to find the slow one
| globals multidisplay=2
| metadata name="Few Records" title=true titleduration=true
| source random records=100
| stats
	by = LIKES_TIRAMISU
	COUNT = count()
;
| metadata name="Many Records" title=true titleduration=true
| source random records=20000
| stats
	by = LIKES_TIRAMISU
	COUNT = count()
`);


addExample("Parser Details", `
#TRACE #PARTS #TOKENS
# Shows how the query is read, in tables above the result. Use one or more of these words,
# they have to be in the first line:
#   TRACE:  every step of reading the query
#   PARTS:  the commands with their parameters
#   TOKENS: the single words, numbers and signs
| source random records=5
| keep FIRSTNAME
| set TEST = [1, 2, 3]
`);
