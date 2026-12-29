/**************************************************************************************************************
 * The example queries of index.html, grouped into tabs.
 *
 * Every tab has:
 *   id			used for the ids of the elements
 *   name		title of the tab
 *   text		shown above the examples
 *   examples	list of { name, query, data }. "data" is optional, and is written into the field for the data
 *
 * @license MIT-License
 **************************************************************************************************************/

//##########################################################################
// Data for the tab "Your Data"
//##########################################################################
const DATA_CSV = `PRODUCT,CATEGORY,PRICE,SOLD,DATE
Tiramisu,Dessert,6.50,120,2026-01-05
Panna Cotta,Dessert,5.80,64,2026-01-05
Espresso,Drink,3.20,310,2026-01-06
Cappuccino,Drink,4.10,205,2026-01-06
Lasagna,Main Course,14.90,88,2026-01-07
"Pizza, Margherita",Main Course,12.50,142,2026-01-07
Minestrone,Starter,7.40,39,2026-01-08
Bruschetta,Starter,6.90,71,2026-01-08`;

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

//##########################################################################
// Parts that are used by multiple queries
//##########################################################################
const RECORD_COLORS = `| formatrecord
	[(VALUE >= 80), "cfw-red"]
	[(VALUE >= 60), "cfw-orange"]
	[(VALUE >= 40), "cfw-yellow"]
	[(VALUE >= 20), "cfw-limegreen"]
	[true, "cfw-green"]`;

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

//##########################################################################
// Tabs
//##########################################################################
const EXAMPLE_TABS = [

//--------------------------------------------------------------------------
// Your Data
//--------------------------------------------------------------------------
{
	id: "your-data"
	, name: "Your Data"
	, text: "Paste your own JSON, CSV, XML or any other text, or open a file. The source \"direct\" reads it. The data stays in your browser, it is not sent anywhere."
	, examples: [
		{ name: "CSV", data: DATA_CSV, query: `# Reads the data from the field above
| source direct
| set REVENUE = round(PRICE * SOLD, 2)
| sort REVENUE reverse=true
| formatfield
	PRICE = ['postfix', " $"]
	REVENUE = [
		  ['threshold', 0, 300, 600, 900, 1200, "bg"]
		, ['postfix', " $"]
	]` }

		, { name: "JSON", data: DATA_JSON, query: `# Values in objects are read with a dot
| source direct
| set TOTAL = cpu.user + cpu.system
| filter status == "online"
| sort TOTAL reverse=true
| formatfield
	TOTAL = [
		  ['threshold', 0, 20, 40, 60, 80, "bg"]
		, ['postfix', " %"]
	]` }

		, { name: "XML", data: DATA_XML, query: `# Creates one record for every person
| source direct as=xmltree
| unbox children replace=true # the list of people
| unbox children replace=true # the people
| set
	ID = attributes.id
	FIRSTNAME = children.[0].text
	LASTNAME = children.[1].text
	COUNTRY = children.[2].text
| keep ID, FIRSTNAME, LASTNAME, COUNTRY` }

		, { name: "Text", data: DATA_TEXT, query: `# Creates one record for every line, and extracts the values
| source direct as=lines
| set
	TIME = substring(line, 0, 19)
	LEVEL = extract(line, ".*(INFO|WARN|ERROR).*")
	MESSAGE = trim( substring(line, 26) )
| keep TIME, LEVEL, MESSAGE
| formatrecord
	[(LEVEL == "ERROR"), "cfw-red"]
	[(LEVEL == "WARN"), "cfw-yellow"]` }

		, { name: "CSV with Semicolons", data: "NAME;CITY;POINTS\nJuno;Zurich;29\nPan;Bern;68\nVenus;Geneva;46", query: `# Other separators than a comma have to be defined
| source direct
	as = csv
	csvSeparator = ";"
| sort POINTS reverse=true` }

		, { name: "Chart", data: DATA_CSV, query: `| source direct
| set REVENUE = round(PRICE * SOLD, 2)
| chart
	type = bar
	by = CATEGORY
	x = PRODUCT
	xtype = category
	y = REVENUE
	height = "350px"` }

		, { name: "Statistics", data: DATA_CSV, query: `| source direct
| stats
	by = CATEGORY
	PRODUCTS = count()
	SOLD = sum(SOLD)
	AVG_PRICE = avg(PRICE)
| set AVG_PRICE = round(AVG_PRICE, 2)
| sort SOLD reverse=true` }
	]
}

//--------------------------------------------------------------------------
// Display
//--------------------------------------------------------------------------
, {
	id: "display"
	, name: "Display"
	, text: "The command \"display\" defines how the records are shown, \"displayfields\" does the same for values that contain records."
	, examples: [
		{ name: "Table", query: `| source random records=100
| keep FIRSTNAME, LASTNAME, LOCATION, VALUE, LIKES_TIRAMISU
| filter VALUE >= 40
| sort VALUE reverse=true
| formatfield
	VALUE = ['threshold', 0, 50, 70, 80, 90, "bg"]
	LIKES_TIRAMISU = ['boolean']
| display as=table
	menu=true` }

		, { name: "Sticky Header", query: `| source random records=200
| display
	as = table
	sticky = true # the header stays visible while scrolling` }

		, { name: "Sort Options", query: `# Adds a selection to the menu
| source random records=200
| display
	sortoptions = {
		  "Firstname": [ [FIRSTNAME], ['asc'] ]
		, "Highest Value": [ [VALUE], ['desc'] ]
		, "Location and Lastname": [ [LOCATION, LASTNAME], ['asc', 'asc'] ]
	}` }

		, { name: "Visible Fields", query: `# The other fields are still part of the data
| source random records=20
| display
	as = table
	visiblefields = [FIRSTNAME, LASTNAME, LOCATION, VALUE]` }

		, { name: "Panels", query: `| source random records=8
${RECORD_COLORS}
| display as=panels
	titlefields=[INDEX, FIRSTNAME, LASTNAME]
	titleformat='{0}: {1} {2}'
	visiblefields=[LOCATION, URL, VALUE]` }

		, { name: "Cards", query: `| source random records=12
${RECORD_COLORS}
| display as=cards
	titlefields=[FIRSTNAME, LASTNAME]
	visiblefields=[LOCATION, VALUE, LIKES_TIRAMISU]` }

		, { name: "Tiles", query: `| source random records=60
| keep FIRSTNAME, LASTNAME, VALUE
${RECORD_COLORS}
| display as=tiles
	titlefields=[FIRSTNAME, LASTNAME]
	visiblefields=[VALUE]` }

		, { name: "Properties", query: `| source random records=3
| display as=properties` }

		, { name: "Title", query: `| source random records=5
${RECORD_COLORS}
| display as=title
	titlefields=[FIRSTNAME, LASTNAME, VALUE]
	titleformat='{0} {1}: {2}'` }

		, { name: "Status Bar", query: `# Shows how many records have which color
| source random records=100
${RECORD_COLORS}
| sort VALUE reverse=true
| display as=statusbar
	menu=false` }

		, { name: "Status List", query: `| source random records=15
${RECORD_COLORS}
| sort VALUE reverse=true
| display as=statuslist
	titlefields=[FIRSTNAME, LASTNAME]
	menu=false` }

		, { name: "Status Tiles", query: `| source random records=60
${RECORD_COLORS}
| sort VALUE reverse=true
| display as=statustiles
	menu=false` }

		, { name: "Status Map", query: `| source random records=500
${RECORD_COLORS}
| sort VALUE reverse=true
| display as=statusmap
	menu=false` }

		, { name: "Tile and Bar", query: `| source random records=80
${RECORD_COLORS}
| sort VALUE reverse=true
| display as=tileandbar
	menu=false` }

		, { name: "CSV", query: `| source random records=20
| keep FIRSTNAME, LASTNAME, VALUE
| display as=csv` }

		, { name: "JSON", query: `| source random records=5
| keep FIRSTNAME, LASTNAME, VALUE
| display as=json` }

		, { name: "XML", query: `| source random records=5
| keep FIRSTNAME, LASTNAME, VALUE
| display as=xml` }

		, { name: "displayfields: Tile and Bar", query: `# Every cell contains multiple records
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
	height = "80px"` }

		, { name: "displayfields: Status Map", query: `| source random records=400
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
	width = "500px"` }

		, { name: "displayfields: Table", query: `| source random records=12
| keep LIKES_TIRAMISU, FIRSTNAME, LASTNAME, VALUE
| stats
	by = LIKES_TIRAMISU
	PEOPLE = records()
| displayfields
	fields = PEOPLE
	as = table
	visiblefields = [FIRSTNAME, LASTNAME, VALUE]` }
	]
}

//--------------------------------------------------------------------------
// Charts
//--------------------------------------------------------------------------
, {
	id: "charts"
	, name: "Charts"
	, text: "The command \"chart\" shows the records as a chart, \"chartfields\" creates small charts in the cells of a table."
	, examples: [
		{ name: "Line", query: `| source random type=series records=240
| chart
	type = line
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = COUNT
	height = "400px"` }

		, { name: "Area", query: `| source random type=series records=240
| chart
	type = area
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = COUNT
	height = "400px"` }

		, { name: "Stacked Area", query: `| source random type=series records=240
| chart
	type = area
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = COUNT
	stacked = true
	tension = 0.4 # 0 to 1, makes the lines smoother
	pointradius = 0
	height = "400px"` }

		, { name: "Stepped Line", query: `| source random type=series seriesCount=2 records=60
| chart
	type = steppedline
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = COUNT
	height = "400px"` }

		, { name: "Scatter", query: `| source random type=series records=300
| chart
	type = scatter
	by = CLASS
	x = PRICE
	xtype = linear
	y = TOTAL
	xlabel = "Price"
	ylabel = "Total"
	height = "400px"` }

		, { name: "Bar", query: `| source random records=500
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
	height = "400px"` }

		, { name: "Horizontal Bar", query: `| source random type=batchjobs seriesCount=8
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
	height = "400px"` }

		, { name: "Pie", query: `| source random type=series seriesCount=6 records=60
| chart
	type = pie
	by = ITEM
	x = TIME
	y = COUNT
	aggregation = sum
	height = "400px"` }

		, { name: "Doughnut", query: `| source random type=series seriesCount=20 records=100
| stats
	by = ITEM
	COUNT = sum(COUNT)
| topN n=5 value=COUNT label=ITEM others=true
| chart
	type = doughnut
	by = ITEM
	y = COUNT
	height = "400px"
	legendpos = left` }

		, { name: "Radar", query: `| source random type=series seriesCount=6 records=60
| chart
	type = radar
	by = ITEM
	x = TIME
	y = COUNT
	aggregation = avg
	height = "400px"` }

		, { name: "Polar", query: `| source random type=series seriesCount=6 records=60
| chart
	type = polar
	by = ITEM
	x = TIME
	y = COUNT
	aggregation = avg
	height = "400px"` }

		, { name: "Gantt", query: `# NOTE: the command formatboxplot might be more sufficient for larger data sets.
| source random type=batchjobs seriesCount=1 records=10
| chart
	type = gantt
	by = [SERVICE, NAME]
	x = START # start time in epoch milliseconds
	y = END
	height = "400px"` }

		, { name: "Multiple Values", query: `| source random type=stats seriesCount=1 records=100
| chart
	type = line
	x = TIME
	y = [MIN, AVG, P90, MAX]
	tension = 0.4
	pointradius = 2
	height = "400px"` }

		, { name: "Colors and Labels", query: `| source random type=stats seriesCount=1 records=30
| chart
	type = area
	x = TIME
	y = [MIN, AVG, MAX]
	colors = ["#19e57f", "orange", "cfw-red"]
	xlabel = "Time"
	ylabel = "Response Time"
	legendpos = bottom
	pointlabels = true
	height = "400px"` }

		, { name: "Thresholds", query: `| source random type=series seriesCount=1 records=100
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
	]` }

		, { name: "Multiple Charts", query: `| source random type=series seriesCount=6 records=300
| chart
	type = area
	by = [WAREHOUSE, ITEM]
	x = TIME
	y = COUNT
	multichart = true
	multicharttitle = true
	multichartcolumns = 3
	height = "150px"
	showlegend = false` }

		, { name: "Zoom", query: `# Select a part of the chart with the mouse
| source random type=stats seriesCount=1 records=200
| chart
	type = area
	x = TIME
	y = [MIN, AVG, MAX]
	zoom = true
	height = "400px"` }

		, { name: "Details", query: `# Shows the records below the chart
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
	detailsposition = bottom` }

		, { name: "chartfields: Areas", query: `# Every cell contains the records for a chart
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
	width = "200px"` }

		, { name: "chartfields: Bars", query: `| source random type=stats seriesCount=6 records=20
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
	width = "400px"` }
	]
}

//--------------------------------------------------------------------------
// Format
//--------------------------------------------------------------------------
, {
	id: "format"
	, name: "Format"
	, text: "Commands to change how values look, and to add links, buttons and box plots."
	, examples: [
		{ name: "formatfield: Basics", query: `| source random records=50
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
	]` }

		, { name: "formatfield: Thresholds", query: `| source random type=numbers records=50
| keep THOUSANDS, FLOAT, BIG_DECIMAL
| formatfield
	[THOUSANDS, FLOAT] = [
		  ['separators']
		, ['threshold', 0, 1000, 1000^2, 1000^3, 1000^4, "text"]
	]
	BIG_DECIMAL = ['threshold', 0, 200000, 400000, 600000, 800000, "bg"]` }

		, { name: "formatfield: Conditions", query: `| source random type=various records=50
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
	]` }

		, { name: "formatfield: Lists", query: `| source random type=arrays records=10
| keep ARRAY_NUMBERS, ARRAY_STRINGS, ARRAY_MIXED
| formatfield
	ARRAY_NUMBERS = ['list', "numbers"]
	ARRAY_STRINGS = ['list', "bullets"]
	ARRAY_MIXED = ['list', "none"]` }

		, { name: "formatboxplot: Statistics", query: `| source random type=series seriesCount=15 records=100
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
	)` }

		, { name: "formatboxplot: Durations", query: `# Looks like a gantt chart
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
	DURATION = duration` }

		, { name: "formatboxplot: Bars", query: `| source random records=30
| keep FIRSTNAME, LASTNAME, VALUE
| set VALUE = if(random() > 50, VALUE, VALUE * -1)
| formatboxplot
	min = if(VALUE <= 0, VALUE, 0)
	max = if(VALUE >= 0, VALUE, 0)
	width = "40vw"
	relative = true
	color = if(VALUE < 0, "red", "green")` }

		, { name: "formatcss: By Value", query: `# The style depends on the values of other fields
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
	)` }

		, { name: "formatcss: Color per Group", query: `| source random type=series seriesCount=4 records=10
| formatcss
	fields = ITEM
	style = "background-color: "+randomColorGroup(ITEM, 50, 100, 30, 40)+"; color: white; padding: 4px;"` }

		, { name: "formatlink: Basic", query: `| source random records=20
| formatlink
	newtab = true # open the link in a new tab
	FIRSTNAME = URL # FIRSTNAME becomes a link, the address is the value of URL
| keep FIRSTNAME, LASTNAME, LOCATION` }

		, { name: "formatlink: Custom Address", query: `| source random records=20
| formatlink
	newtab = true
	style = if(LIKES_TIRAMISU, "color: limegreen;", "color: tomato;")
	LOCATION = "https://en.wikipedia.org/w/index.php?search="+encode(LOCATION)
| keep FIRSTNAME, LOCATION, LIKES_TIRAMISU` }

		, { name: "formatquery: Basic", query: `# The button executes another query
| source random records=20
| keep FIRSTNAME, LASTNAME, VALUE
| formatquery
	query = \`| source random records=1000 | filter FIRSTNAME == '\`+FIRSTNAME+\`' \`` }

		, { name: "formatquery: Multiple Buttons", query: `| source random records=20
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
	height = "50vh"\`` }
	]
}

//--------------------------------------------------------------------------
// Sort and Filter
//--------------------------------------------------------------------------
, {
	id: "sort-filter"
	, name: "Sort and Filter"
	, text: "Commands to choose, sort and rename records and fields."
	, examples: [
		{ name: "filter: Compare", query: `# Multiple conditions are combined with AND
| source random records=1000
| filter
	FIRSTNAME == "Venus"
	VALUE >= 50` }

		, { name: "filter: AND, OR, NOT", query: `| source random records=1000
| filter
	(FIRSTNAME == "Luna" OR FIRSTNAME == "Hera")
	AND NOT (LIKES_TIRAMISU == false)
	AND VALUE > 20` }

		, { name: "filter: Regex", query: `# Names that end with "son" or "berg"
| source random records=500
| filter LASTNAME ~= ".*(son|berg)$"
| keep FIRSTNAME, LASTNAME` }

		, { name: "filter: Functions", query: `| source random records=500
| filter
	contains(LOCATION, "a")
	AND length(FIRSTNAME) <= 4
| keep FIRSTNAME, LOCATION` }

		, { name: "sort: Multiple Fields", query: `| source random records=200
| keep LOCATION, LASTNAME, FIRSTNAME, VALUE
| sort LOCATION, LASTNAME, FIRSTNAME` }

		, { name: "sort: Reverse", query: `# Highest values first, only the first 10
| source random records=200
| sort VALUE reverse=true
| top 10` }

		, { name: "sort: Null Values", query: `# Records without a lastname are at the end
| source random records=100
| keep LASTNAME, FIRSTNAME
| sort LASTNAME reversenulls=true` }

		, { name: "keep", query: `# Only these fields, in this order
| source random records=50
| keep LASTNAME, FIRSTNAME, VALUE` }

		, { name: "remove", query: `| source random records=50
| remove ID, URL, INDEX, LAST_LOGIN` }

		, { name: "move", query: `| source random records=50
| move before=ID INDEX, VALUE
| move after=LASTNAME LIKES_TIRAMISU` }

		, { name: "rename", query: `| source random records=50
| keep FIRSTNAME, LASTNAME, LIKES_TIRAMISU
| rename
	FIRSTNAME = "First Name"
	LASTNAME = "Last Name"
	LIKES_TIRAMISU = "Likes Tiramisu?"` }

		, { name: "hide", query: `# Hidden fields are not shown, but can still be used and downloaded
| source random records=50
| hide ID, URL, INDEX, TIME, LAST_LOGIN` }

		, { name: "unhide", query: `# Shows the field VALUE again
| source random records=50
| hide ID, URL, INDEX, TIME, LAST_LOGIN, VALUE
| unhide VALUE` }
	]
}

//--------------------------------------------------------------------------
// Stats
//--------------------------------------------------------------------------
, {
	id: "stats"
	, name: "Stats"
	, text: "Commands to group records and to calculate statistics."
	, examples: [
		{ name: "stats: Groups", query: `| source random records=1000
| stats
	by = LOCATION
	COUNT = count()
	AVG = avg(VALUE)
	MAX = max(VALUE)
| set AVG = round(AVG, 1)
| sort COUNT reverse=true
| top 10` }

		, { name: "stats: Multiple Fields", query: `| source random type=series records=500
| stats
	by = [WAREHOUSE, ITEM]
	TOTAL = sum(COUNT)
	MEDIAN = median(COUNT)
	P90 = perc(COUNT, 90)
	STDEV = stdev(COUNT)
| set STDEV = round(STDEV, 2)
| sort WAREHOUSE, ITEM` }

		, { name: "stats: All Records", query: `# Without "by", there is one record for everything
| source random records=1000
| stats
	RECORDS = count()
	NO_LASTNAME = countnulls(LASTNAME)
	LIKE_TIRAMISU = countif(LIKES_TIRAMISU, true)
	AVG = avg(VALUE)
| display as=panels menu=false` }

		, { name: "statsmatrix: Basic", query: `# One column for every value of CLASS
| source random type=series records=300
| sort CLASS
| statsmatrix
	column = CLASS
	row = ITEM
	COUNT = sum(COUNT)
| sort ITEM` }

		, { name: "statsmatrix: Multiple Values", query: `| source random type=series records=300
| sort CLASS
| statsmatrix
	column = CLASS
	row = [WAREHOUSE, ITEM]
	RECORDS = count()
	PRICE = max( round(PRICE, 2) )
| sort WAREHOUSE, ITEM` }

		, { name: "aggregate: Groups", query: `# Keeps all records, and adds the statistics to each of them
| source random records=200
| keep LOCATION, FIRSTNAME, VALUE
| aggregate
	by = LOCATION
	COUNT = count()
	MAX = max(VALUE)
| sort LOCATION` }

		, { name: "aggregate: Share of Total", query: `| source random records=20
| keep FIRSTNAME, VALUE
| aggregate TOTAL = sum(VALUE)
| set SHARE = round(VALUE / TOTAL * 100, 1)
| sort SHARE reverse=true
| formatfield SHARE = ['postfix', " %"]` }

		, { name: "crates: Numbers", query: `# Groups the values into ranges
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
	height = "350px"` }

		, { name: "crates: Alphabet", query: `# Groups the names by their first letter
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
| formatfield NAMES = ['list', "none"]` }

		, { name: "crates: Time", query: `# Rounds the time to 5 minutes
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
| formatfield CRATE = ['timestamp', "yyyy-MM-DD HH:mm"]` }

		, { name: "topN: With Others", query: `# The 5 highest values, the rest is one record
| source random records=1000
| stats
	by = LOCATION
	COUNT = count()
| topN
	n = 5
	value = COUNT
	label = LOCATION
	others = true` }

		, { name: "topN: Chart", query: `| source random type=series seriesCount=20 records=100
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
	height = "350px"` }
	]
}

//--------------------------------------------------------------------------
// Compare
//--------------------------------------------------------------------------
, {
	id: "compare"
	, name: "Compare"
	, text: "The command \"resultcompare\" compares the results of two queries. Queries are separated by a semicolon."
	, examples: [
		{ name: "Two Results", query: `${PRICES_OLD}
; # ===== second query =====
${PRICES_NEW}
; # ===== compares both results =====
| resultcompare by=PRODUCT` }

		, { name: "Current and Previous", query: `# Statistics of two random results
| source random records=2000
| stats
	by = FIRSTNAME
	COUNT = count()
	VALUE = avg(VALUE)
;
| mimic # executes the commands of the query above again
| resultcompare by=FIRSTNAME
| sort "VALUE_%" reverse=true` }

		, { name: "Time Frames", query: `# Compares the selected time frame with the one before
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
	TIME_Diff = ['duration', "ms"]` }

		, { name: "Labels", query: `${PRICES_OLD}
;
${PRICES_NEW}
;
| resultcompare
	by = PRODUCT
	labelOld = " (Old)"
	labelYoung = " (New)"
	labelDiff = " (Diff)"
	labelDiffPercent = " (%)"` }

		, { name: "Only Percent", query: `# Numbers are compared in percent, everything else is not compared
${PRICES_OLD}
;
${PRICES_NEW}
;
| resultcompare
	by = PRODUCT
	absolute = false
	strings = false
	booleans = false` }

		, { name: "Percent Format", query: `${PRICES_OLD}
;
${PRICES_NEW}
;
| resultcompare
	by = PRODUCT
	absolute = false
	percentformat = [
		  ['percent', 1, -1, "bg", ""]
		, ['align', "center"]
	]` }

		, { name: "Multiple Fields", query: `# A record is identified by two fields
| source random type=series seriesCount=8 records=50
| stats
	by = [WAREHOUSE, ITEM]
	COUNT = sum(COUNT)
| sort WAREHOUSE, ITEM
;
| resultcopy
| set COUNT = COUNT + random(-200, 200)
;
| resultcompare by=[WAREHOUSE, ITEM]` }

		, { name: "Only Changes", query: `# Shows the products with another price
${PRICES_OLD}
;
${PRICES_NEW}
;
| resultcompare by=PRODUCT
| filter PRICE_A != null AND PRICE_B != null AND PRICE_A != PRICE_B
| keep PRODUCT, PRICE_A, PRICE_B, PRICE_Diff, "PRICE_%"` }

		, { name: "By Name", query: `# Chooses the results by their names, the one in the middle is not compared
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
	by = PRODUCT` }
	]
}

//--------------------------------------------------------------------------
// Web
//--------------------------------------------------------------------------
, {
	id: "web"
	, name: "Web"
	, text: "The source \"web\" loads data from the internet. The servers of these examples permit requests of other websites (CORS), many others do not."
	, examples: [
		{ name: "JSON", query: `| source web
	url = "https://jsonplaceholder.typicode.com/users"
| unbox # gets the values out of the objects
	replace=true
	name
	email
	address.city
	company.catchPhrase` }

		, { name: "Weather Forecast", query: `# The next days in Zurich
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
	height = "400px"` }

		, { name: "CSV", query: `# Prices of stocks from 2000 to 2010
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
	height = "400px"` }

		, { name: "Scatter Chart", query: `# Power and consumption of cars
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
	height = "400px"` }

		, { name: "XML", query: `# Libraries used by a Java project
| source web
	as = xml
	url = "https://cdn.jsdelivr.net/gh/junit-team/junit4@r4.13.2/pom.xml"
| filter contains(key, "dependencies.dependency") AND text != ""
| keep key, tag, text` }

		, { name: "HTML Tables", query: `# Reads a table of an article of Wikipedia
| source web
	as = htmltables
	url = "https://en.wikipedia.org/api/rest_v1/page/html/List_of_highest_mountains_on_Earth"
| filter length(data) > 5
| unbox data replace=true
| top 50` }

		, { name: "Lines", query: `# Reads a text file and searches for links
| source web
	as = lines
	url = "https://cdn.jsdelivr.net/npm/jquery@3.6.0/README.md"
| filter contains(line, "(https://") == true
| set LINK = extractBounds(line, "(", ")")
| keep LINK, line` }

		, { name: "HTTP Response", query: `# Status, headers and content of the response
| source web
	as = http
	url = "https://jsonplaceholder.typicode.com/todos/1"
| display as=properties` }

		, { name: "Send Data", query: `| source web
	method = "POST"
	url = "https://jsonplaceholder.typicode.com/posts"
	headers = {'Content-Type': 'application/json; charset=UTF-8'}
	body = {
		  "title": "Hello"
		, "body": "This is only a test, the server does not save anything."
		, "userId": 2
	}` }

		, { name: "Multiple Addresses", query: `# One request for every value
| source web
	each = [1, 2, 3]
	url = "https://jsonplaceholder.typicode.com/users/"+sourceEach()
| keep id, name, email, phone` }

		, { name: "Pagination", query: `# Loads page 1 to 3
| source web
	url = "https://jsonplaceholder.typicode.com/posts?_limit=5&_page="+sourcepage()
	pagination = true
	pageinitial = 1
	page = sourcepage() + 1
	pageend = (sourcepage() > 3) # sourcepage() is already the next page
	pagemax = 10
| keep id, title` }

		, { name: "Join", query: `# Combines the answers of two requests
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
| sort DONE reverse=true` }
	]
}

//--------------------------------------------------------------------------
// Multi Queries & Results
//--------------------------------------------------------------------------
, {
	id: "multi"
	, name: "Multi Queries & Results"
	, text: "Multiple queries are separated by a semicolon. Commands like \"resultjoin\" work with the results of the previous queries."
	, examples: [
		{ name: "Side by Side", query: `| globals multidisplay=2 # number of columns
| metadata name="Some People" title=true
| source random records=10
| keep LOCATION, VALUE
;
| metadata name="By Location" title=true
| source random records=300
| stats by=LOCATION AVG=avg(VALUE)
| set AVG = round(AVG, 1)
| chart type=bar x=LOCATION xtype=category y=AVG height="300px"` }

		, { name: "Dashboard", query: `| globals multidisplay=true # every query defines its own width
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
| display menu=false` }

		, { name: "resultcompare", query: `${PRICES_OLD}
;
${PRICES_NEW}
;
| resultcompare by=PRODUCT` }

		, { name: "resultconcat", query: `# Combines the results of all previous queries
| source random records=3
| keep FIRSTNAME, VALUE
| set QUERY = "first"
;
| source random records=5
| keep FIRSTNAME, VALUE
| set QUERY = "second"
;
| resultconcat` }

		, { name: "resultconcat: By Name", query: `| metadata name="One"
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
| resultconcat "One", "Three"` }

		, { name: "resultcopy", query: `# Shows the same data in two ways
| globals multidisplay=2
| metadata name="Original" title=true
| source random records=4
| keep FIRSTNAME, LIKES_TIRAMISU, VALUE
| display menu=false
;
| metadata name="Copy" title=true
| resultcopy
| display as=panels menu=false` }

		, { name: "resultjoin: Left", query: `# Keeps all records of the first result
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
	join = left` }

		, { name: "resultjoin: Inner", query: `# Keeps only the records that exist in both results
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
	remove = false # also show the original results` }

		, { name: "resultremove", query: `# Removes a result that should not be shown
| metadata name="People"
| source random records=20
| keep FIRSTNAME, VALUE
;
| metadata name="Highest Values" title=true
| resultcopy "People"
| sort VALUE reverse=true
| top 5
| resultremove "People"` }

		, { name: "mimic: Repeat a Query", query: `| globals multidisplay=2
| metadata name="First" title=true
| source random records=10
| keep FIRSTNAME, VALUE
| sort VALUE reverse=true
;
| metadata name="Second" title=true
| mimic # executes the commands of the previous query` }

		, { name: "mimic: Template", query: `| metadata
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
| mimic name="format"` }
	]
}

//--------------------------------------------------------------------------
// Data Analytics & Finance
//--------------------------------------------------------------------------
, {
	id: "analytics"
	, name: "Data Analytics & Finance"
	, text: "Commands for time series, prices and statistical analysis."
	, examples: [
		{ name: "bollbands", query: `# Bollinger Bands: moving average with an upper and a lower limit
| source random type=trading seriesCount=1 records=200
| sort TIME
| bollbands by=NAME field=CLOSE period=20 precision=5
| chart
	by = NAME
	x = TIME
	y = [CLOSE, 'boll-upper', 'boll-movavg', 'boll-lower']
	ymin = null
	pointradius = 0
	height = "400px"` }

		, { name: "changepoint", query: `# Finds the points where the level of the values changes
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
	height = "400px"` }

		, { name: "crates", query: `# Distribution of the price changes in percent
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
	height = "400px"` }

		, { name: "decompose", query: `# Splits the values into trend, seasonal and residual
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
	height = "150px"` }

		, { name: "forwardfill", query: `# Replaces missing values with the previous one
| source random type=series seriesCount=1 records=100
| set
	ORIGINAL = random(0, 100, 50) # 50% of the values are null
	FILLED = ORIGINAL
| sort TIME
| forwardfill FILLED
| chart
	x = TIME
	y = [FILLED, ORIGINAL]
	height = "400px"` }

		, { name: "index", query: `# Compares the development of prices, every series starts with 100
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
	height = "400px"` }

		, { name: "movavg", query: `# Moving averages of 5 and 30 values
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
	height = "400px"` }

		, { name: "movdiff", query: `# Difference in percent to the previous values, shows the direction of the trend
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
	height = "400px"` }

		, { name: "movoutlier", query: `# Outliers compared to the values around them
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
	height = "250px"` }

		, { name: "movstdev", query: `# Moving standard deviation, shows how much prices change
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
	height = "400px"` }

		, { name: "outlier", query: `# Outliers compared to all values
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
	height = "250px"` }

		, { name: "percentiles", query: `# Shows how many percent of the values are lower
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
	height = "400px"` }

		, { name: "psar", query: `# Parabolic SAR (stop and reverse), shows when a trend turns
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
	height = "400px"` }

		, { name: "resultcompare", query: `# Compares prices before and after a random change of up to 20%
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
| sort "AVG_%" reverse=true` }

		, { name: "rsi", query: `# Relative Strength Index, above 70 is overbought and below 30 oversold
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
	]` }

		, { name: "score", query: `# Rates records with weighted rules: name = [weight, value]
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
	DETAILS = ['list', "bullets", "10px", false]` }
	]
}

];
